#!/usr/bin/env bash
# End-to-end API smoke test. Usage: ADMIN_EMAIL=… ADMIN_PASSWORD=… scripts/smoke.sh http://localhost:3250
# Creates and deletes a test route; leaves a throwaway rider account and one test report (reject it in /admin).
set -euo pipefail
BASE="${1:?base url}"
JAR="$(mktemp)"; RJAR="$(mktemp)"; trap 'rm -f "$JAR" "$RJAR"' EXIT
pass=0; fail=0
check() { # name, expected substring, actual
  if [[ "$3" == *"$2"* ]]; then pass=$((pass+1)); echo "ok   $1"; else fail=$((fail+1)); echo "FAIL $1 -> ${3:0:200}"; fi
}
post() { curl -s -X POST "$BASE$1" -H 'content-type: application/json' "${@:3}" -d "$2"; }

check "home page" 'lang="ar"' "$(curl -s "$BASE/")"
plan=$(post /api/plan '{"from":{"lat":30.0216,"lng":31.4797,"name":"Smoke New Cairo"},"to":{"lat":30.0444,"lng":31.2357,"name":"Smoke Tahrir"}}')
check "plan uses surveyed bus" '"bus"' "$plan"
check "plan flags unknown fares" '"fareComplete":false' "$plan"
check "metro + bus combo" '"metro"' "$(post /api/plan '{"from":{"lat":29.9602,"lng":31.2569,"name":"Smoke Maadi"},"to":{"lat":30.0911,"lng":31.322,"name":"Smoke Heliopolis"}}')"
check "no demo routes left" '"routes":[]' "$(curl -s "$BASE/api/explore?type=microbus&q=DEMO")"
check "surveyed microbus routes" 'TFC23-' "$(curl -s "$BASE/api/explore?type=microbus&q=giza")"
check "departure time gives clock times" '"departMinute":600' "$(post /api/plan '{"from":{"lat":30.04435,"lng":31.2356,"name":"Smoke Sadat"},"to":{"lat":29.84887,"lng":31.33423,"name":"Smoke Helwan"},"modes":["metro"],"departMinute":600}')"
check "metro flagged closed at 02:00" '"warning":"closed"' "$(post /api/plan '{"from":{"lat":30.04435,"lng":31.2356,"name":"Smoke Sadat"},"to":{"lat":29.84887,"lng":31.33423,"name":"Smoke Helwan"},"modes":["metro"],"departMinute":120}')"
check "arrive-by times" '"arriveMinute":5' "$(post /api/plan '{"from":{"lat":30.04435,"lng":31.2356,"name":"Smoke Sadat"},"to":{"lat":29.84887,"lng":31.33423,"name":"Smoke Helwan"},"modes":["metro"],"arriveByMinute":540}')"
check "surveyed routes have Arabic names" '"name_ar":"من ' "$(curl -s "$BASE/api/explore?type=bus&q=1062")"
check "surveyed stops have Arabic names" 'مجمع محكمة الجيزة' "$(curl -s "$BASE/api/nearby?lat=30.0108&lng=31.2073&radius=400")"
check "popular destinations" '"category":"landmark"' "$(curl -s "$BASE/api/places/popular")"
check "live report posts" '"windowMin":120' "$(post /api/live '{"routeId":"M2","kind":"crowded"}')"
check "live report visible" '"kind":"crowded"' "$(curl -s "$BASE/api/live?routes=M2")"
check "live report rejects bad kind" 'kind' "$(post /api/live '{"routeId":"M2","kind":"party"}')"
check "monorail is routable" '"routeId":"MR"' "$(post /api/plan '{"from":{"lat":30.059,"lng":31.338,"name":"Smoke Nasr City"},"to":{"lat":30.006,"lng":31.77,"name":"Smoke Justice City"},"departMinute":600}')"
check "metro hours are the official timetable" '05:15–23:40' "$(curl -s "$BASE/api/routes/M1")"
check "data sources page" '"road-routes"' "$(curl -s "$BASE/api/data-sources")"
check "cron refuses without secret" 'Unauthorized' "$(curl -s "$BASE/api/cron/freshness")"
check "metro fare band" '"totalFare":15' "$(post /api/plan '{"from":{"lat":30.04435,"lng":31.2356,"name":"Sadat"},"to":{"lat":29.84887,"lng":31.33423,"name":"Helwan"}}')"
check "places local" 'Tahrir Square' "$(curl -s "$BASE/api/places?q=tahrir")"
check "nearby" '"Sadat"' "$(curl -s "$BASE/api/nearby?lat=30.0444&lng=31.2357")"
check "explore stations" '"lines":"M1,M2"' "$(curl -s "$BASE/api/explore?type=metro&q=sadat")"
check "route detail" '"Helwan"' "$(curl -s "$BASE/api/routes/M1")"
check "admin needs login" 'Please sign in' "$(curl -s "$BASE/api/admin/analytics")"
check "bad login" 'Wrong email' "$(post /api/auth/login '{"email":"nobody@wasalny.test","password":"x"}')"
LOGIN=$(printf '{"email":"%s","password":"%s"}' "$ADMIN_EMAIL" "$ADMIN_PASSWORD")
check "admin login" '"success":true' "$(post /api/auth/login "$LOGIN" -c "$JAR")"
check "analytics" '"searches"' "$(curl -s -b "$JAR" "$BASE/api/admin/analytics")"
created=$(post /api/admin/routes '{"id":"SMOKE-1","type":"brt","ref":"SMOKE-1","nameEn":"Smoke test route","nameAr":"خط اختبار","verification":"unverified","dataSource":"smoke test","isDemo":true,"stops":["Q10275942","Q10275853"],"oneWay":true,"fare":{"type":"flat","fare":9}}' -b "$JAR")
check "create route" '"SMOKE-1"' "$created"
check "planner sees new route" 'SMOKE-1' "$(post /api/plan '{"from":{"lat":29.95985,"lng":31.25807,"name":"Smoke Maadi"},"to":{"lat":29.84887,"lng":31.33423,"name":"Smoke Helwan"},"modes":["brt"]}')"
check "one-way route not reversed" '"journeys":[]' "$(post /api/plan '{"from":{"lat":29.84887,"lng":31.33423,"name":"Smoke Helwan"},"to":{"lat":29.95985,"lng":31.25807,"name":"Smoke Maadi"},"modes":["brt"]}')"
check "delete route" '"success":true' "$(curl -s -b "$JAR" -X DELETE "$BASE/api/admin/routes/SMOKE-1")"
check "CTA bus priced" '"fareVerification":"estimated"' "$plan"
check "set route fare" '"updated":["TFC23-P_O_14_CA033-1"]' "$(post /api/admin/fares/routes '{"items":[{"routeId":"TFC23-P_O_14_CA033-1","fare":11}],"verification":"community","dataSource":"smoke test"}' -b "$JAR")"
check "planner uses new fare" '"fare":11' "$(post /api/plan '{"from":{"lat":30.167107,"lng":31.440291,"name":"Smoke Nahda"},"to":{"lat":30.117599,"lng":31.360995,"name":"Smoke Shams Club"},"modes":["microbus"]}')"
check "clear route fare" '"updated":["TFC23-P_O_14_CA033-1"]' "$(post /api/admin/fares/routes '{"items":[{"routeId":"TFC23-P_O_14_CA033-1","fare":null}],"verification":"community","dataSource":"smoke test"}' -b "$JAR")"
check "metro fare not editable per route" '"shared fare group"' "$(post /api/admin/fares/routes '{"items":[{"routeId":"M1","fare":1}],"verification":"community","dataSource":"smoke test"}' -b "$JAR")"
check "admin freshness" '"probedAt"' "$(curl -s -b "$JAR" "$BASE/api/admin/freshness")"
check "validation" 'nameEn' "$(post /api/admin/routes '{"type":"microbus","nameEn":"x","stops":[]}' -b "$JAR")"
check "report" '"success":true' "$(post /api/reports '{"kind":"other","message":"Smoke test report, safe to reject"}')"
check "offline metro data" '"fares"' "$(curl -s "$BASE/api/offline/rail")"
check "privacy page" 'html' "$(curl -s "$BASE/privacy")"
check "app may call the API" 'access-control-allow-origin: https://localhost' "$(curl -s -D- -o /dev/null -H 'Origin: https://localhost' "$BASE/api/data-sources" | tr 'A-Z' 'a-z')"
check "other sites may not" 'none' "$(curl -s -D- -o /dev/null -H 'Origin: https://evil.test' "$BASE/api/data-sources" | grep -i access-control || echo none)"
APPUSER=$(printf '{"name":"Smoke App","email":"app-%s@wasalny.test","password":"smoke-pass-123"}' "$(date +%s)")
TOKEN=$(post /api/auth/register "$APPUSER" -H 'x-wasalny-client: app' | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
check "app sign-in by token" 'Smoke App' "$(curl -s -H "Authorization: Bearer $TOKEN" "$BASE/api/auth/me")"
check "delete needs password" 'Wrong password' "$(curl -s -X DELETE "$BASE/api/auth/me" -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"password":"nope"}')"
check "delete account" '"success":true' "$(curl -s -X DELETE "$BASE/api/auth/me" -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"password":"smoke-pass-123"}')"
check "deleted account is gone" '"data":null' "$(curl -s -H "Authorization: Bearer $TOKEN" "$BASE/api/auth/me")"
EMAIL="smoke-$(date +%s)@wasalny.test"
REGISTER=$(printf '{"name":"Smoke Rider","email":"%s","password":"smoke-pass-123"}' "$EMAIL")
check "register" '"success":true' "$(post /api/auth/register "$REGISTER" -c "$RJAR")"
check "rider history" '"success":true' "$(curl -s -b "$RJAR" "$BASE/api/me/history")"
check "rider not admin" 'Admins only' "$(curl -s -b "$RJAR" "$BASE/api/admin/routes")"
echo "passed $pass, failed $fail"; [[ $fail -eq 0 ]]

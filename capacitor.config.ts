import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.wasalny.transit",
  appName: "WASALNY",
  webDir: "dist-mobile",
  backgroundColor: "#1769AA",
  plugins: {
    // startAppShell() hides the launch screen once the first screen has drawn.
    SplashScreen: { launchAutoHide: false, backgroundColor: "#1769AA", showSpinner: false },
    LocalNotifications: { smallIcon: "ic_stat_wasalny", iconColor: "#1769AA" },
  },
};

export default config;

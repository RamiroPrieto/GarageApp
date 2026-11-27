import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function getExpoPushToken(): Promise<string | null> {
  if (Platform.OS === "web" || !Device.isDevice) {
    console.info("[notifications] Push registration skipped: physical device required");
    return null;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const currentPermissions = await Notifications.getPermissionsAsync();
  const permission = currentPermissions.status === "granted"
    ? currentPermissions
    : await Notifications.requestPermissionsAsync();
  if (permission.status !== "granted") {
    console.warn("[notifications] Push permission was not granted");
    return null;
  }

  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) {
    console.warn("[notifications] Push registration skipped: EAS project ID is missing");
    return null;
  }

  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  console.info("[notifications] Expo push token obtained");
  return token.data;
}

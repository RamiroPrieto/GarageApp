import { Ionicons } from "@expo/vector-icons";
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { colors } from "../../theme/colors";
import { styles } from "./Settings.styles";
import { RootStackParamList } from "../../navigation/navigation.types";
import { useI18n } from "../../context/I18nContext";
import { useAuth } from "../../context/AuthContext";
import { useDialog } from "../../context/DialogContext";
import { deleteMyAccount } from "../../api/users.api";

export function SettingsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { language, setPreference, t } = useI18n();
  const { logout, endSession, user } = useAuth();
  const { show } = useDialog();
  const handleLogout = () => {
    show(
      t("settings.logoutTitle"),
      t("settings.logoutMessage"),
      [
        { text: t("settings.cancel"), style: "cancel" },
        {
          text: t("settings.logout"),
          style: "destructive",
          onPress: () => void logout(),
        },
      ]
    );
  };

  const deleteAccount = async () => {
    try {
      await deleteMyAccount();
      await endSession();
    } catch (error) {
      const code = (error as { code?: string }).code;
      show(
        t("common.error"),
        code === "ACCOUNT_HAS_CREDITS"
          ? t("deleteAccount.hasCredits")
          : code === "ACCOUNT_HAS_RESERVATIONS"
            ? t("deleteAccount.hasReservations")
            : t("common.unknownError"),
        [{ text: t("common.ok") }],
      );
    }
  };

  const confirmDeleteAccount = () => {
    show(t("deleteAccount.title"), t("deleteAccount.message"), [
      { text: t("settings.cancel"), style: "cancel" },
      { text: t("deleteAccount.confirm"), style: "destructive", onPress: () => void deleteAccount() },
    ]);
  };

  const selectLanguage = () => {
    show(t("language.selectTitle"), t("language.selectMessage"), [
      { text: t("language.es"), onPress: () => void setPreference("es") },
      { text: t("language.en"), onPress: () => void setPreference("en") },
      { text: t("language.it"), onPress: () => void setPreference("it") },
      { text: t("settings.cancel"), style: "cancel" },
    ]);
  };

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top"]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>{t("settings.eyebrow")}</Text>

        <Text style={styles.title}>
          {t("settings.title")}
        </Text>

        <Pressable style={styles.profileCard} onPress={() => navigation.navigate('EditProfile')}>
          {user?.profileImage ? <Image source={{ uri: user.profileImage }} style={styles.avatarImage} /> : <Text style={styles.avatar}>{`${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase() || 'U'}</Text>}

          <View style={styles.profileText}>
            <Text style={styles.profileName}>
              {user ? `${user.firstName} ${user.lastName}` : t("settings.profileName")}
            </Text>

            <Text style={styles.profileEmail}>
              {user?.email ?? t("settings.profileSubtitle")}
            </Text>
          </View>

          <Text style={styles.edit}>
            {t("settings.edit")}
          </Text>
        </Pressable>

        <Text style={styles.sectionLabel}>
          {t("settings.preferences")}
        </Text>

        <View style={styles.group}>
          <Pressable style={styles.publishParking} onPress={() => void Linking.openSettings()}><View style={styles.rowText}><Text style={styles.rowTitle}>{t("settings.notifications")}</Text><Text style={styles.rowSubtitle}>{t("settings.notificationsSubtitle")}</Text></View><Ionicons name="chevron-forward" size={17} color={colors.primary} /></Pressable>
        </View>

        <Text style={styles.sectionLabel}>
          {t("settings.management")}
        </Text>

        <View style={styles.group}>
          <Pressable
            style={({ pressed }) => [
              styles.publishParking,
              pressed && { opacity: 0.7 },
            ]}
            onPress={() => navigation.navigate("MyParkings")}
          >
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{t("management.manageParkings")}</Text>
              <Text style={styles.rowSubtitle}>{t("settings.vehiclesSubtitle")}</Text>
            </View>
            <Ionicons name="car-outline" size={21} color={colors.primary} />
          </Pressable>

          <Pressable style={styles.publishParking} onPress={() => navigation.navigate("OwnerBookings")}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{t("management.manageBookings")}</Text>
              <Text style={styles.rowSubtitle}>{t("management.manageBookingsSubtitle")}</Text>
            </View>
            <Ionicons name="calendar-outline" size={21} color={colors.primary} />
          </Pressable>

          <Pressable style={styles.publishParking} onPress={() => navigation.navigate("MyVehicles")}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{t("management.manageVehicles")}</Text>
              <Text style={styles.rowSubtitle}>{t("management.manageVehiclesSubtitle")}</Text>
            </View>
            <Ionicons name="car-sport-outline" size={21} color={colors.primary} />
          </Pressable>
        </View>

        <Text style={styles.sectionLabel}>
          {t("settings.settings")}
        </Text>

        <View style={styles.group}>

          <Pressable style={styles.publishParking} onPress={() => navigation.navigate('Terms')}><View style={styles.rowText}><Text style={styles.rowTitle}>{t("settings.privacy")}</Text><Text style={styles.rowSubtitle}>{t("settings.privacySubtitle")}</Text></View><Ionicons name="chevron-forward" size={17} color={colors.primary} /></Pressable>

          <Pressable style={styles.publishParking} onPress={selectLanguage}>
            <View style={styles.rowText}><Text style={styles.rowTitle}>{t("settings.language")}</Text></View>
            <Text style={styles.rowValue}>{t(`language.${language}`)}</Text>
            <Ionicons name="chevron-forward" size={17} color={colors.primary} />
          </Pressable>

          <Pressable style={styles.publishParking} onPress={() => navigation.navigate('Support')}><View style={styles.rowText}><Text style={styles.rowTitle}>{t("settings.help")}</Text><Text style={styles.rowSubtitle}>{t("settings.helpSubtitle")}</Text></View><Ionicons name="chevron-forward" size={17} color={colors.primary} /></Pressable>
        </View>

        <Text style={styles.sectionLabel}>
          {t("settings.account")}
        </Text>

        <View style={styles.group}>
          <Pressable
            style={({ pressed }) => [
              styles.logout,
              pressed && { opacity: 0.7 },
            ]}
            onPress={handleLogout}
          >
            <Ionicons
              name="log-out-outline"
              size={20}
              color={colors.danger}
            />

            <Text style={styles.logoutText}>
              {t("settings.logout")}
            </Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.logout, pressed && { opacity: 0.7 }]}
            onPress={confirmDeleteAccount}
          >
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
            <Text style={styles.logoutText}>{t("deleteAccount.action")}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

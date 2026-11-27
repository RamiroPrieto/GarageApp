import { Alert } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { createParking } from "../../api/garage.api";
import { RootStackParamList } from "../../navigation/navigation.types";
import { ParkingForm } from "./ParkingForm";
import { useI18n } from "../../context/I18nContext";

type Props = NativeStackScreenProps<RootStackParamList, "CreateParking">;

export function CreateParkingScreen({ navigation }: Props) {
  const { t } = useI18n();
  return (
    <ParkingForm
      title={t("parkingManagement.createTitle")}
      submitLabel={t("parkingManagement.createSubmit")}
      onBack={() => navigation.goBack()}
      onSubmit={createParking}
      onSuccess={() => Alert.alert(t("parkingManagement.createSuccessTitle"), t("parkingManagement.createSuccessMessage"), [{ text: t("common.ok"), onPress: () => navigation.navigate("MyParkings") }])}
    />
  );
}

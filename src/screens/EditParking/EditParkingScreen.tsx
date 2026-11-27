import { Alert } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { updateParking } from "../../api/garage.api";
import { ParkingForm } from "../CreateParking/ParkingForm";
import { RootStackParamList } from "../../navigation/navigation.types";
import { useI18n } from "../../context/I18nContext";

type Props = NativeStackScreenProps<RootStackParamList, "EditParking">;

export function EditParkingScreen({ navigation, route }: Props) {
  const { t } = useI18n();
  const { parking } = route.params;

  return (
    <ParkingForm
      initialParking={parking}
      title={t("parkingManagement.editTitle")}
      submitLabel={t("parkingManagement.editSubmit")}
      onBack={() => navigation.goBack()}
      onSubmit={(values) => updateParking(parking.id, values)}
      onSuccess={() => Alert.alert(t("parkingManagement.editSuccessTitle"), t("parkingManagement.editSuccessMessage"), [{ text: t("common.ok"), onPress: () => navigation.goBack() }])}
    />
  );
}

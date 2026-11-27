import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useRef, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  geocodeParkingAddress,
  ParkingCoordinates,
} from "../../api/garage.api";
import { Button } from "../../components/Button";
import { Input } from "../../components/Input";
import { colors } from "../../theme/colors";
import {
  CreateParkingDto,
  Parking,
  ParkingType,
} from "../../types/garage.types";
import { styles } from "./CreateParking.styles";
import { Currency } from "../../types/garage.types";
import { useI18n } from "../../context/I18nContext";

type FormValues = Record<
  | "title"
  | "description"
  | "address"
  | "city"
  | "country"
  | "pricePerHour"
  | "pricePerDay"
  | "maxHeight"
  | "maxWidth",
  string
>;

type ParkingFormProps = {
  initialParking?: Parking;
  submitLabel: string;
  title: string;
  onBack: () => void;
  onSubmit: (parking: CreateParkingDto) => Promise<unknown>;
  onSuccess: () => void;
};

const addressFields: Array<keyof FormValues> = ["address", "city", "country"];
const parkingTypes = Object.values(ParkingType);

function valueOrEmpty(value: string | null | undefined) {
  return value == null ? "" : String(value);
}

function getInitialValues(parking?: Parking): FormValues {
  return {
    title: parking?.title ?? "",
    description: parking?.description ?? "",
    address: parking?.address ?? "",
    city: parking?.city ?? "",
    country: parking?.country ?? "",
    pricePerHour: valueOrEmpty(parking?.pricePerHour),
    pricePerDay: valueOrEmpty(parking?.pricePerDay),
    maxHeight: valueOrEmpty(parking?.maxHeight),
    maxWidth: valueOrEmpty(parking?.maxWidth),
  };
}

function getInitialCoordinates(parking?: Parking): ParkingCoordinates | null {
  const latitude = Number(parking?.latitude);
  const longitude = Number(parking?.longitude);

  return Number.isFinite(latitude) && Number.isFinite(longitude)
    ? { latitude, longitude }
    : null;
}

export function ParkingForm({
  initialParking,
  submitLabel,
  title,
  onBack,
  onSubmit,
  onSuccess,
}: ParkingFormProps) {
  const { t } = useI18n();
  const [values, setValues] = useState<FormValues>(() => getInitialValues(initialParking));
  const [errors, setErrors] = useState<Partial<Record<keyof FormValues, string>>>({});
  const [covered, setCovered] = useState(initialParking?.covered ?? false);
  const [parkingType, setParkingType] = useState<ParkingType>(initialParking?.parkingType ?? ParkingType.Garage);
  const [currency, setCurrency] = useState<Currency>(initialParking?.currency ?? "EUR");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [coordinates, setCoordinates] = useState<ParkingCoordinates | null>(() => getInitialCoordinates(initialParking));
  const [locationError, setLocationError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [coverPhoto, setCoverPhoto] = useState<string | null>(
    () => initialParking?.photos?.find((photo) => photo.isCover)?.imageUrl ?? initialParking?.photos?.[0]?.imageUrl ?? null,
  );
  const geocodingRequest = useRef(0);
  const resolvedAddress = useRef<string | null>(initialParking ? [initialParking.address, initialParking.city, initialParking.country].join(", ") : null);

  const updateValue = (field: keyof FormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (addressFields.includes(field)) {
      geocodingRequest.current += 1;
      resolvedAddress.current = null;
      setCoordinates(null);
      setLocationError(null);
      setIsGeocoding(false);
    }
  };

  const geocodeAddress = async () => {
    const address = values.address.trim();
    const city = values.city.trim();
    const country = values.country.trim();
    if (!address || !city || !country) return;

    const locationKey = [address, city, country].join(", ");
    if (resolvedAddress.current === locationKey || isGeocoding) return;

    const requestId = geocodingRequest.current + 1;
    geocodingRequest.current = requestId;
    setIsGeocoding(true);
    setCoordinates(null);
    setLocationError(null);

    try {
      const result = await geocodeParkingAddress(address, city, country);
      if (requestId !== geocodingRequest.current) return;
      if (
        !Number.isFinite(result.latitude) ||
        !Number.isFinite(result.longitude) ||
        result.latitude < -90 ||
        result.latitude > 90 ||
        result.longitude < -180 ||
        result.longitude > 180
      ) {
        throw new Error(t("parkingForm.locationInvalid"));
      }
      resolvedAddress.current = locationKey;
      setCoordinates(result);
    } catch (error) {
      if (requestId !== geocodingRequest.current) return;
      setLocationError(error instanceof Error ? error.message : t("parkingForm.locationNotFound"));
    } finally {
      if (requestId === geocodingRequest.current) setIsGeocoding(false);
    }
  };

  const parseOptionalNumber = (value: string) => (value.trim() === "" ? undefined : Number(value));

  const pickCoverPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setRequestError(t("parkingForm.photoPermission"));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.4,
      base64: true,
    });
    const asset = result.assets?.[0];
    if (result.canceled || !asset?.base64) return;

    const image = `data:${asset.mimeType ?? "image/jpeg"};base64,${asset.base64}`;
    if (image.length > 2_600_000) {
      setRequestError(t("parkingForm.photoTooLarge"));
      return;
    }

    setCoverPhoto(image);
    setRequestError(null);
  };

  const handleSubmit = async () => {
    const nextErrors: Partial<Record<keyof FormValues, string>> = {};
    (["title", "address", "city", "country", "pricePerHour"] as Array<keyof FormValues>).forEach((field) => {
      if (!values[field].trim()) nextErrors[field] = t("parkingForm.required");
    });
    (["pricePerHour", "pricePerDay", "maxHeight", "maxWidth"] as Array<keyof FormValues>).forEach((field) => {
      const number = Number(values[field]);
      if (values[field].trim() && (!Number.isFinite(number) || number <= 0)) nextErrors[field] = t("parkingForm.invalidNumber");
    });
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    if (isGeocoding || !coordinates) {
      setLocationError(isGeocoding ? t("parkingForm.locationWait") : t("parkingForm.locationNotFound"));
      return;
    }

    const parking: CreateParkingDto = {
      title: values.title.trim(),
      address: values.address.trim(),
      city: values.city.trim(),
      country: values.country.trim(),
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      pricePerHour: Number(values.pricePerHour),
      currency,
      covered,
      parkingType,
    };
    parking.description = values.description.trim();
    if (coverPhoto) parking.coverPhoto = coverPhoto;
    (["pricePerDay", "maxHeight", "maxWidth"] as const).forEach((field) => {
      const number = parseOptionalNumber(values[field]);
      if (number !== undefined) parking[field] = number;
    });

    try {
      setIsSubmitting(true);
      setRequestError(null);
      await onSubmit(parking);
      onSuccess();
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : t("parkingForm.saveError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <KeyboardAvoidingView style={styles.safeArea} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View style={styles.header}>
            <Pressable onPress={onBack} style={styles.backButton} accessibilityLabel={t("management.back")}><Ionicons name="arrow-back" size={22} color={colors.text} /></Pressable>
            <View style={styles.headerText}><Text style={styles.eyebrow}>{t("parkingForm.eyebrow")}</Text><Text style={styles.title}>{title}</Text></View>
          </View>
          <Text style={styles.sectionTitle}>{t("parkingForm.photoTitle")}</Text>
          <Pressable style={styles.photoPicker} onPress={() => void pickCoverPhoto()}>
            {coverPhoto ? <Image source={{ uri: coverPhoto }} style={styles.parkingPhoto} /> : <View style={styles.photoPlaceholder}><Ionicons name="image-outline" size={28} color={colors.primary} /><Text style={styles.photoPlaceholderText}>{t("parkingForm.addPhoto")}</Text></View>}
            {coverPhoto && <View style={styles.photoBadge}><Text style={styles.photoBadgeText}>{t("parkingForm.changePhoto")}</Text></View>}
          </Pressable>
          <Text style={styles.photoHint}>{t("parkingForm.photoHint")}</Text>
          <Input label={`${t("parkingForm.title")} *`} value={values.title} onChangeText={(value) => updateValue("title", value)} error={errors.title} placeholder={t("parkingForm.titlePlaceholder")} />
          <Input label={t("parkingForm.description")} value={values.description} onChangeText={(value) => updateValue("description", value)} placeholder={t("parkingForm.descriptionPlaceholder")} multiline style={styles.multilineInput} />
          <Input label={`${t("parkingForm.address")} *`} value={values.address} onChangeText={(value) => updateValue("address", value)} onBlur={geocodeAddress} error={errors.address} placeholder={t("parkingForm.addressPlaceholder")} />
          <Input label={`${t("parkingForm.city")} *`} value={values.city} onChangeText={(value) => updateValue("city", value)} onBlur={geocodeAddress} error={errors.city} placeholder={t("parkingForm.city")} />
          <Input label={`${t("parkingForm.country")} *`} value={values.country} onChangeText={(value) => updateValue("country", value)} onBlur={geocodeAddress} error={errors.country} placeholder={t("parkingForm.country")} />
          <Text style={styles.sectionTitle}>{t("parkingForm.location")}</Text>
          {isGeocoding && <Text style={styles.locationHint}>{t("parkingForm.searchingLocation")}</Text>}
          {coordinates && <Text style={styles.locationSuccess}>{t("parkingForm.locationFound")}</Text>}
          {!isGeocoding && !coordinates && !locationError && <Text style={styles.locationHint}>{t("parkingForm.locationAuto")}</Text>}
          {locationError && <Text style={styles.requestError}>{locationError}</Text>}
          <Text style={styles.sectionTitle}>{t("parkingForm.parkingType")} *</Text>
          <View style={styles.typeOptions}>{parkingTypes.map((type) => <Pressable key={type} style={[styles.typeOption, parkingType === type && styles.typeOptionSelected]} onPress={() => setParkingType(type)}><Text style={[styles.typeText, parkingType === type && styles.typeTextSelected]}>{type}</Text></Pressable>)}</View>
          <Text style={styles.sectionTitle}>{t("management.currency")}</Text>
          <View style={styles.typeOptions}>{(["EUR", "USD"] as Currency[]).map((value) => <Pressable key={value} style={[styles.typeOption, currency === value && styles.typeOptionSelected]} onPress={() => setCurrency(value)}><Text style={[styles.typeText, currency === value && styles.typeTextSelected]}>{value === "EUR" ? "EUR (€)" : "USD ($)"}</Text></Pressable>)}</View>
          <Input label={`${t("management.pricePerHour")} *`} value={values.pricePerHour} onChangeText={(value) => updateValue("pricePerHour", value)} error={errors.pricePerHour} keyboardType="decimal-pad" placeholder="0" />
          <Input label={t("parkingForm.pricePerDay")} value={values.pricePerDay} onChangeText={(value) => updateValue("pricePerDay", value)} error={errors.pricePerDay} keyboardType="decimal-pad" placeholder="0" />
          <View style={styles.rowInputs}><View style={styles.halfInput}><Input label={t("parkingForm.maxHeight")} value={values.maxHeight} onChangeText={(value) => updateValue("maxHeight", value)} error={errors.maxHeight} keyboardType="decimal-pad" /></View><View style={styles.halfInput}><Input label={t("parkingForm.maxWidth")} value={values.maxWidth} onChangeText={(value) => updateValue("maxWidth", value)} error={errors.maxWidth} keyboardType="decimal-pad" /></View></View>
          <View style={styles.coveredRow}><View><Text style={styles.coveredTitle}>{t("parkingForm.covered")}</Text><Text style={styles.coveredDescription}>{t("parkingForm.coveredDescription")}</Text></View><Switch value={covered} onValueChange={setCovered} trackColor={{ false: colors.border, true: colors.primary }} thumbColor={colors.text} /></View>
          {requestError && <Text style={styles.requestError}>{requestError}</Text>}
          <Button title={submitLabel} onPress={handleSubmit} loading={isSubmitting} disabled={isGeocoding || !coordinates} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

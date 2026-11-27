import { View, Text, ActivityIndicator, Pressable, TextInput } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { CompositeNavigationProp, useFocusEffect, useNavigation } from "@react-navigation/native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { autocompleteAddresses, getNearbyParkings, getPlaceDetails, PlaceSuggestion, reverseGeocodeLocation } from "../../api/garage.api";
import { Parking } from "../../types/garage.types";
import { ParkingCard } from "../../components/ParkingCard/ParkingCard";
import { globalStyles } from "../../theme/global.styles";
import { useUserLocation } from "../../hooks/useUserLocation";
import { MainTabParamList, RootStackParamList } from "../../navigation/navigation.types";
import { styles } from "./Home.Styles";
import { colors } from "../../theme/colors";
import { getUpcomingReservation } from "../../api/reservation.api";
import { Reservation } from "../../types/reservation.types";
import { UpcomingReservationCard } from "../../components/UpcomingReservationCard";
import { useI18n } from "../../context/I18nContext";
import { useAuth } from "../../context/AuthContext";

const FALLBACK_LOCATION = { latitude: 45.0703, longitude: 7.6869 };
type Coordinates = typeof FALLBACK_LOCATION;
type HomeNavigationProp = CompositeNavigationProp<BottomTabNavigationProp<MainTabParamList, "Home">, NativeStackNavigationProp<RootStackParamList>>;

function getDefaultReservationWindow() {
  // Next quarter of an hour at least five minutes away, so the proposed start is
  // still in the future while the user reviews and pays.
  const quarter = 15 * 60 * 1000;
  const startDatetime = new Date(Math.ceil((Date.now() + 5 * 60 * 1000) / quarter) * quarter);
  const endDatetime = new Date(startDatetime.getTime() + 60 * 60 * 1000);
  return { startDatetime: startDatetime.toISOString(), endDatetime: endDatetime.toISOString() };
}

export function HomeScreen() {
  const [parkings, setParkings] = useState<Parking[]>([]);
  const [selectedParking, setSelectedParking] = useState<Parking | null>(null);
  const [upcomingReservation, setUpcomingReservation] = useState<Reservation | null>(null);
  const [upcomingDismissed, setUpcomingDismissed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [addressQuery, setAddressQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searchLocation, setSearchLocation] = useState<Coordinates | null>(null);
  const [mapLocationLabel, setMapLocationLabel] = useState<string | null>(null);
  const [isSearchingAddresses, setIsSearchingAddresses] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [selectingAddress, setSelectingAddress] = useState(false);
  const mapRef = useRef<MapView>(null);
  const navigation = useNavigation<HomeNavigationProp>();
  const { t, language } = useI18n();
  const { user, refreshUser } = useAuth();
  const { location, error } = useUserLocation();
  // Render the map immediately. Requests wait for a real/cached GPS coordinate
  // (or an explicit location failure), avoiding unnecessary fallback queries.
  const mapLocation = searchLocation ?? location ?? FALLBACK_LOCATION;
  const resultsLocation = searchLocation ?? location ?? (error ? FALLBACK_LOCATION : null);

  useEffect(() => {
    if (!resultsLocation) return;
    // Do not remove a parking from Home merely because it is booked during the
    // default one-hour window. Availability is validated on the selected dates
    // by the reservation endpoint when the user actually books.
    void getNearbyParkings(resultsLocation.latitude, resultsLocation.longitude, 5)
      .then(setParkings)
      .catch((loadError) => console.log("ERROR CARGANDO PARKINGS:", loadError));
  }, [resultsLocation?.latitude, resultsLocation?.longitude]);

  useEffect(() => {
    if (!resultsLocation) return;
    let active = true;
    setMapLocationLabel(null);
    void reverseGeocodeLocation(resultsLocation)
      .then(({ city, country }) => {
        if (active) setMapLocationLabel(`${city}, ${country}`.toUpperCase());
      })
      .catch(() => {
        if (active) setMapLocationLabel(null);
      });
    return () => { active = false; };
  }, [resultsLocation?.latitude, resultsLocation?.longitude]);

  useEffect(() => {
    if (!location || searchLocation) return;
    mapRef.current?.animateToRegion({ ...location, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 350);
  }, [location?.latitude, location?.longitude, searchLocation]);

  useEffect(() => {
    if (!searchOpen || addressQuery.trim().length < 3) {
      setSuggestions([]);
      setIsSearchingAddresses(false);
      setSearchError(false);
      return;
    }
    let active = true;
    const timeout = setTimeout(() => {
      setIsSearchingAddresses(true);
      setSearchError(false);
      void autocompleteAddresses(addressQuery.trim(), {
        ...mapLocation,
        languageCode: language === "es" ? "es-419" : language,
      }).then((items) => {
        if (active) setSuggestions(items);
      }).catch(() => {
        if (!active) return;
        setSuggestions([]);
        setSearchError(true);
      }).finally(() => {
        if (active) setIsSearchingAddresses(false);
      });
    }, 300);
    return () => { active = false; clearTimeout(timeout); };
  }, [addressQuery, searchOpen, mapLocation, language]);

  useFocusEffect(useCallback(() => {
    void refreshUser().catch(() => undefined);
    void getUpcomingReservation().then(setUpcomingReservation)
      .catch((loadError) => console.log("ERROR CARGANDO PRÓXIMA RESERVA:", loadError));
  }, [refreshUser]));

  useEffect(() => {
    setUpcomingDismissed(false);
  }, [upcomingReservation?.id, upcomingReservation?.status]);

  const selectAddress = async (suggestion: PlaceSuggestion) => {
    try {
      setSelectingAddress(true);
      const place = await getPlaceDetails(suggestion.placeId);
      const target = { latitude: place.latitude, longitude: place.longitude };
      setAddressQuery(place.formattedAddress);
      setSuggestions([]);
      setSearchLocation(target);
      setSearchOpen(false);
      mapRef.current?.animateToRegion({ ...target, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 350);
    } catch (searchError) { console.log("ERROR OBTENIENDO DIRECCIÓN:", searchError); }
    finally { setSelectingAddress(false); }
  };

  return <View style={globalStyles.map}>
    <MapView ref={mapRef} style={{ flex: 1 }} provider={PROVIDER_GOOGLE} mapType="standard" initialRegion={{ ...mapLocation, latitudeDelta: 0.02, longitudeDelta: 0.02 }}>
      {parkings.map((parking) => <Marker key={parking.id} coordinate={{ latitude: Number(parking.latitude), longitude: Number(parking.longitude) }} onPress={() => setSelectedParking(parking)} pinColor={colors.primary} />)}
    </MapView>
    <View style={styles.header}>
      {searchOpen ? <View style={styles.searchContainer}>
        <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
        <TextInput autoFocus value={addressQuery} onChangeText={setAddressQuery} placeholder={t("home.searchAddress")} placeholderTextColor={colors.textMuted} style={styles.searchInput} autoCorrect={false} />
        <Pressable onPress={() => { setSearchOpen(false); setAddressQuery(""); setSuggestions([]); setSearchError(false); }} hitSlop={8}><Ionicons name="close" size={20} color={colors.textSecondary} /></Pressable>
        {(isSearchingAddresses || suggestions.length > 0 || selectingAddress || searchError || addressQuery.trim().length >= 3) && <View style={styles.suggestions}>
          {(isSearchingAddresses || selectingAddress) && <View style={styles.suggestionStatus}><ActivityIndicator color={colors.primary} /></View>}
          {!isSearchingAddresses && !selectingAddress && suggestions.map((suggestion) => <Pressable key={suggestion.placeId} style={styles.suggestion} onPress={() => void selectAddress(suggestion)}><Ionicons name="location-outline" size={18} color={colors.accent} /><Text style={styles.suggestionText}>{suggestion.description}</Text></Pressable>)}
          {!isSearchingAddresses && !selectingAddress && suggestions.length === 0 && <View style={styles.suggestionStatus}><Text style={styles.suggestionStatusText}>{t(searchError ? "home.searchUnavailable" : "home.noAddressResults")}</Text></View>}
        </View>}
      </View> : <><View><Text style={styles.city}>{mapLocationLabel ?? ""}</Text><Text style={styles.title}>{t("home.nearbyParking")}</Text></View><View style={styles.headerActions}><Pressable style={styles.creditsButton} onPress={() => navigation.navigate("BuyCredits")}><Text style={styles.creditsText}>🪙 {user?.creditBalance ?? 0}</Text><Text style={styles.creditsPlus}>+</Text></Pressable><Pressable style={styles.searchButton} onPress={() => setSearchOpen(true)}><Ionicons name="search-outline" size={20} color={colors.textSecondary} /></Pressable></View></>}
    </View>
    {selectedParking && <ParkingCard parking={selectedParking} onClose={() => setSelectedParking(null)} onReserve={(parking) => navigation.navigate("Reservation", { parking, ...getDefaultReservationWindow() })} />}
    {upcomingReservation && !upcomingDismissed && !selectedParking && <UpcomingReservationCard reservation={upcomingReservation} onClose={() => setUpcomingDismissed(true)} onPress={() => navigation.navigate("BookingDetails", { reservationId: upcomingReservation.id })} />}
  </View>;
}

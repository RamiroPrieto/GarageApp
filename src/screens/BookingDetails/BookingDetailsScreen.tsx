import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { cancelReservation, confirmCustomerReservationStart, confirmOwnerReservationStart, getReservation } from '../../api/reservation.api';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { useI18n } from '../../context/I18nContext';
import { RootStackParamList } from '../../navigation/navigation.types';
import { Reservation } from '../../types/reservation.types';
import { formatCurrency } from '../../utils/currency';
import { colors } from '../../theme/colors';
import { styles } from './BookingDetails.styles';

type Props = NativeStackScreenProps<RootStackParamList, 'BookingDetails'>;

export function BookingDetailsScreen({ route, navigation }: Props) {
  const { user } = useAuth();
  const { t, dateLocale } = useI18n();
  const { show } = useDialog();
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(new Date());

  const load = useCallback(async () => {
    try {
      setError(null);
      setReservation(await getReservation(route.params.reservationId));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : t('reservations.loadError'));
    } finally {
      setLoading(false);
    }
  }, [route.params.reservationId, t]);

  useFocusEffect(useCallback(() => {
    void load();
    const timer = setInterval(() => {
      setNow(new Date());
      void load();
    }, 10_000);
    return () => clearInterval(timer);
  }, [load]));

  const start = async () => {
    if (!reservation || starting) return;
    try {
      setStarting(true);
      const isOwner = reservation.parking?.ownerId === user?.id;
      await (isOwner
        ? confirmOwnerReservationStart(reservation.id)
        : confirmCustomerReservationStart(reservation.id));
      await load();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : t('reservations.startError'));
    } finally {
      setStarting(false);
    }
  };

  const cancel = async () => {
    if (!reservation) return;
    try {
      await cancelReservation(reservation.id);
      await load();
    } catch {
      await load();
      setError(t('bookingActions.cancelError'));
    }
  };

  const confirmCancel = () => show(t('bookingActions.cancelTitle'), t('bookingActions.cancelMessage'), [
    { text: t('bookingActions.keep'), style: 'cancel' },
    { text: t('bookingActions.cancelPending'), style: 'destructive', onPress: () => void cancel() },
  ]);

  if (loading) return <SafeAreaView style={styles.safeArea}><View style={styles.state}><ActivityIndicator color={colors.primary} /></View></SafeAreaView>;
  if (!reservation) return <SafeAreaView style={styles.safeArea}><View style={styles.state}><Text style={styles.error}>{error}</Text></View></SafeAreaView>;

  const startDate = new Date(reservation.startDatetime);
  const endDate = new Date(reservation.endDatetime);
  const isOwner = reservation.parking?.ownerId === user?.id;
  const canStart = reservation.status === 'CONFIRMED' && startDate.getTime() - now.getTime() <= 10 * 60 * 1000 && endDate > now;
  const ownStarted = isOwner ? Boolean(reservation.ownerStartedAt) : Boolean(reservation.customerStartedAt);
  const otherStarted = isOwner ? Boolean(reservation.customerStartedAt) : Boolean(reservation.ownerStartedAt);
  const waitingMessage = reservation.status === 'ACTIVE'
    ? t('reservations.bookingStarted')
    : ownStarted
      ? t(isOwner ? 'reservations.waitingForCustomer' : 'reservations.waitingForOwner')
      : otherStarted
        ? t(isOwner ? 'reservations.customerStartedNeedsYou' : 'reservations.ownerStartedNeedsYou')
        : null;

  return <SafeAreaView style={styles.safeArea} edges={['top']}><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <Pressable style={styles.back} onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={22} color={colors.text} /></Pressable>
    <Text style={styles.eyebrow}>{isOwner ? t('bookingDetails.ownerEyebrow') : t('bookingDetails.customerEyebrow')}</Text>
    <Text style={styles.title}>{reservation.parking?.title}</Text>
    <View style={styles.card}>
      <Text style={styles.label}>{t('bookingDetails.address')}</Text><Text style={styles.value}>{reservation.parking?.address}, {reservation.parking?.city}</Text>
      <Text style={styles.label}>{t('bookingDetails.schedule')}</Text><Text style={styles.value}>{startDate.toLocaleString(dateLocale, { dateStyle: 'medium', timeStyle: 'short' })} — {endDate.toLocaleTimeString(dateLocale, { timeStyle: 'short' })}</Text>
      <Text style={styles.label}>{t('bookingDetails.total')}</Text><Text style={styles.price}>{formatCurrency(reservation.totalPrice, reservation.currency, dateLocale)}</Text>
      {isOwner && <><Text style={styles.label}>{t('bookingDetails.customer')}</Text><Text style={styles.value}>{reservation.user?.firstName} {reservation.user?.lastName}</Text></>}
    </View>
    <View style={styles.notice}><Ionicons name="information-circle-outline" size={20} color={colors.accent} /><Text style={styles.noticeText}>{t('bookingDetails.startInfo')}</Text></View>
    {canStart && !ownStarted && <Pressable style={[styles.startButton, starting && styles.startButtonDisabled]} onPress={() => void start()} disabled={starting}><Text style={styles.startText}>{starting ? t('reservations.starting') : t('reservations.start')}</Text></Pressable>}
    {reservation.status === 'PENDING' && reservation.userId === user?.id && <Pressable style={[styles.startButton, { backgroundColor: colors.danger }]} onPress={confirmCancel}><Text style={styles.startText}>{t('bookingActions.cancelPending')}</Text></Pressable>}
    {waitingMessage && <Text style={reservation.status === 'ACTIVE' ? styles.active : styles.waiting}>{waitingMessage}</Text>}
    {error && <Text style={styles.error}>{error}</Text>}
  </ScrollView></SafeAreaView>;
}

import { Linking, ScrollView, Text, View } from 'react-native';
import { API_URL } from '../../api/api';
import { useI18n } from '../../context/I18nContext';
import { styles } from './Terms.styles';

export function TermsScreen() {
  const { language, t } = useI18n();
  const open = (page: 'privacy' | 'terms') => void Linking.openURL(`${API_URL}/${page}?lang=${language}`).catch(() => undefined);

  return <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
    <Text style={styles.eyebrow}>GARAGEAPP</Text>
    <Text style={styles.title}>{t('terms.title')}</Text>
    <View style={styles.card}>
      <Text style={styles.heading}>{t('terms.platformTitle')}</Text>
      <Text style={styles.text}>{t('terms.platformText')}</Text>
      <Text style={styles.heading}>{t('terms.paymentsTitle')}</Text>
      <Text style={styles.text}>{t('terms.paymentsText')}</Text>
      <Text style={styles.heading}>{t('terms.responsibilityTitle')}</Text>
      <Text style={styles.text}>{t('terms.responsibilityText')}</Text>
      <Text style={styles.heading}>{t('terms.privacyTitle')}</Text>
      <Text style={styles.text}>{t('terms.privacyText')}</Text>
      <Text accessibilityRole="link" style={styles.link} onPress={() => open('terms')}>{t('terms.fullTerms')}</Text>
      <Text accessibilityRole="link" style={styles.link} onPress={() => open('privacy')}>{t('terms.fullPrivacy')}</Text>
      <Text style={styles.updated}>{t('terms.updated')}</Text>
    </View>
  </ScrollView>;
}

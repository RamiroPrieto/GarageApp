import { Pressable, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { colors } from '../../theme/colors';
import { globalStyles } from '../../theme/global.styles';
import { typography } from '../../theme/typography';

export function SessionErrorScreen() {
  const { retryRestore, logout } = useAuth();
  const { t } = useI18n();
  return <View style={[globalStyles.screen, { justifyContent: 'center' }]}>
    <Text style={{ color: colors.text, fontSize: 24, ...typography.semiBold }}>{t('session.offlineTitle')}</Text>
    <Text style={{ color: colors.textSecondary, fontSize: 14, lineHeight: 21, marginTop: 10, marginBottom: 24, ...typography.regular }}>{t('session.offlineMessage')}</Text>
    <Button title={t('session.retry')} onPress={retryRestore} />
    <Pressable style={{ padding: 16 }} onPress={() => void logout()}><Text style={{ color: colors.textSecondary, textAlign: 'center', ...typography.medium }}>{t('settings.logout')}</Text></Pressable>
  </View>;
}

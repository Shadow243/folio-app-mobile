import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

import { ModalView } from '@/components/modal-view';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { AppNotification, useMarkAllRead, useMarkRead, useNotifications } from '@/hooks/use-notifications';

// ─── Notification item ────────────────────────────────────────────────────────

function NotificationIcon({ type }: { type: string }) {
  const C = useColors();
  const map: Record<string, { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
    transaction_submitted: { icon: 'time-outline',             color: C.warning },
    transaction_approved:  { icon: 'checkmark-circle-outline', color: C.success },
    transaction_rejected:  { icon: 'close-circle-outline',     color: C.danger },
  };
  const cfg = map[type] ?? { icon: 'notifications-outline', color: C.accent };
  return (
    <View style={[s.notifIcon, { backgroundColor: cfg.color + '18' }]}>
      <Ionicons name={cfg.icon} size={20} color={cfg.color} />
    </View>
  );
}

function NotificationMessage({ n }: { n: AppNotification }) {
  const d = n.data;
  const fmt = (v?: number, c?: string) => v != null ? `${(v / 100).toLocaleString('fr-FR')} ${c ?? ''}` : '';

  switch (d.type) {
    case 'transaction_submitted':
      return `${d.submitter_name} a soumis ${d.tx_type_label} de ${fmt(d.amount, d.currency)} sur "${d.account_name}"${d.requires_approval ? " — en attente d'approbation" : ''}`;
    case 'transaction_approved':
      return `${d.approver_name} a approuvé votre ${d.tx_type_label} de ${fmt(d.amount, d.currency)}`;
    case 'transaction_rejected':
      return `Votre ${d.tx_type_label} de ${fmt(d.amount, d.currency)} a été rejeté${d.rejection_reason ? ` : ${d.rejection_reason}` : ''}`;
    default:
      return 'Nouvelle notification';
  }
}

function NotifItem({ n, onRead }: { n: AppNotification; onRead: (id: string) => void }) {
  const C = useColors();
  return (
    <TouchableOpacity
      style={[s.notifItem, { backgroundColor: n.read ? C.surface : C.accent + '08', borderColor: C.border }]}
      onPress={() => !n.read && onRead(n.id)} activeOpacity={0.75}>
      <NotificationIcon type={n.data.type} />
      <View style={{ flex: 1, gap: 3 }}>
        <ThemedText style={[s.notifText, { color: C.text }]} numberOfLines={3}>
          <NotificationMessage n={n} />
        </ThemedText>
        <ThemedText style={[s.notifTime, { color: C.textSecondary }]}>
          {new Date(n.created_at).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
        </ThemedText>
      </View>
      {!n.read && <View style={[s.unreadDot, { backgroundColor: C.accent }]} />}
    </TouchableOpacity>
  );
}

// ─── Notifications modal ──────────────────────────────────────────────────────

function NotificationsModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const C = useColors();
  const { data } = useNotifications();
  const markRead    = useMarkRead();
  const markAllRead = useMarkAllRead();
  const notifications = data?.data ?? [];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView>
        <View style={[s.modalHeader, { borderBottomColor: C.border }]}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="chevron-back" size={24} color={C.accent} />
          </TouchableOpacity>
          <ThemedText style={[s.modalTitle, { color: C.text }]}>Notifications</ThemedText>
          <TouchableOpacity onPress={() => markAllRead.mutate()} disabled={markAllRead.isPending}>
            <ThemedText style={{ color: C.accent, fontSize: 13, fontWeight: '600' }}>
              Tout lire
            </ThemedText>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
          {notifications.length === 0 ? (
            <View style={s.empty}>
              <Ionicons name="notifications-off-outline" size={40} color={C.textSecondary} />
              <ThemedText style={{ color: C.textSecondary }}>Aucune notification</ThemedText>
            </View>
          ) : (
            notifications.map((n) => (
              <NotifItem key={n.id} n={n} onRead={(id) => markRead.mutate(id)} />
            ))
          )}
        </ScrollView>
      </ModalView>
    </Modal>
  );
}

// ─── Bell button ──────────────────────────────────────────────────────────────

export function NotificationsBell() {
  const C = useColors();
  const [show, setShow] = useState(false);
  const { data } = useNotifications();
  const unread = data?.unread_count ?? 0;

  return (
    <>
      <TouchableOpacity style={s.bell} onPress={() => setShow(true)} activeOpacity={0.7}>
        <Ionicons name="notifications-outline" size={24} color={C.text} />
        {unread > 0 && (
          <View style={[s.badge, { backgroundColor: C.danger }]}>
            <ThemedText style={s.badgeText}>{unread > 9 ? '9+' : unread}</ThemedText>
          </View>
        )}
      </TouchableOpacity>
      <NotificationsModal visible={show} onClose={() => setShow(false)} />
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  bell: { position: 'relative', padding: 4 },
  badge: {
    position: 'absolute', top: 0, right: 0,
    minWidth: 16, height: 16, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { fontSize: 9, fontWeight: '800', color: '#FFFFFF' },

  modal: { flex: 1 },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  list: { padding: Spacing.four, gap: Spacing.two, paddingBottom: Spacing.five },

  notifItem: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    borderRadius: 14, padding: 12, borderWidth: 1,
  },
  notifIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  notifText: { fontSize: 14, lineHeight: 20 },
  notifTime: { fontSize: 11 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },

  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.six },
});

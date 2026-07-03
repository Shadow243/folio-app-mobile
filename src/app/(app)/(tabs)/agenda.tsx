import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator } from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert, Modal, RefreshControl, ScrollView, StyleSheet,
  TextInput, TouchableOpacity, View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { DatePicker } from '@/components/date-picker';
import { ModalView } from '@/components/modal-view';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useOrganisations } from '@/hooks/use-organisations';
import { useOrgStore } from '@/store/organisation.store';
import { OrgSwitcher } from '@/components/org-switcher';
import { useAcceptInvitation, useMyInvitations } from '@/hooks/use-user-search';
import {
  PRIORITY_COLOR, PRIORITY_LABEL,
  Task, TaskPriority,
  useCreateTask, useDeleteTask, useTasks, useToggleTask,
} from '@/hooks/use-tasks';
import { getErrorMessage } from '@/lib/api';

// ─── Constants ────────────────────────────────────────────────────────────────

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const DAYS_SHORT = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: 'urgent', label: '🔴 Urgent' },
  { value: 'high',   label: '🟠 Haute' },
  { value: 'medium', label: '🔵 Moyenne' },
  { value: 'low',    label: '⚪ Basse' },
];

// ─── Calendar (fiable — grille simple avec indicateurs) ───────────────────────

function MiniCalendar({
  selectedDate, onSelect, tasksByDate,
}: {
  selectedDate: Date;
  onSelect: (d: Date) => void;
  tasksByDate: Map<string, Task[]>;
}) {
  const C     = useColors();
  const [view, setView] = useState(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));

  const year  = view.getFullYear();
  const month = view.getMonth();
  const today = new Date();

  const firstDay    = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells       = Array.from({ length: firstDay + daysInMonth }, (_, i) =>
    i < firstDay ? null : i - firstDay + 1
  );

  function navMonth(dir: -1 | 1) {
    setView(new Date(year, month + dir, 1));
  }

  return (
    <View style={[cal.wrap, { backgroundColor: C.surface, borderColor: C.border }]}>
      {/* Header */}
      <View style={cal.header}>
        <TouchableOpacity onPress={() => navMonth(-1)} style={cal.navBtn}>
          <Ionicons name="chevron-back" size={18} color={C.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setView(new Date())}>
          <ThemedText style={[cal.monthLabel, { color: C.text }]}>{MONTHS[month]} {year}</ThemedText>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navMonth(1)} style={cal.navBtn}>
          <Ionicons name="chevron-forward" size={18} color={C.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Jours de la semaine */}
      <View style={cal.daysRow}>
        {DAYS_SHORT.map((d) => (
          <ThemedText key={d} style={[cal.dayLabel, { color: C.textSecondary }]}>{d}</ThemedText>
        ))}
      </View>

      {/* Grille */}
      <View style={cal.grid}>
        {cells.map((day, idx) => {
          if (!day) return <View key={`e-${idx}`} style={cal.cell} />;

          const dateStr   = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const date      = new Date(year, month, day);
          const isToday   = date.toDateString() === today.toDateString();
          const isSelected= date.toDateString() === selectedDate.toDateString();
          const dayTasks  = tasksByDate.get(dateStr) ?? [];
          const hasPending = dayTasks.some((t) => !t.is_completed);
          const hasOverdue = dayTasks.some((t) => !t.is_completed && t.due_date && t.due_date < new Date().toISOString().slice(0, 10));

          const dotColor = hasOverdue ? '#FF4D4D' : hasPending ? '#B5F23D' : C.textSecondary;

          return (
            <TouchableOpacity
              key={day}
              style={[cal.cell, isSelected && { backgroundColor: C.accent, borderRadius: 10 }]}
              onPress={() => { onSelect(date); }}
              activeOpacity={0.65}>
              <ThemedText style={[cal.dayNum, {
                color: isSelected ? C.accentFg : isToday ? C.accent : C.text,
                fontWeight: isToday || isSelected ? '800' : '500',
              }]}>{day}</ThemedText>
              {/* Indicateur de tâches sous le jour */}
              {dayTasks.length > 0 && !isSelected && (
                <View style={{ flexDirection: 'row', gap: 2, marginTop: 1 }}>
                  {dayTasks.slice(0, 3).map((_, i) => (
                    <View key={i} style={[cal.taskDot, { backgroundColor: PRIORITY_COLOR[dayTasks[i]?.priority] ?? dotColor }]} />
                  ))}
                </View>
              )}
              {dayTasks.length > 0 && isSelected && (
                <ThemedText style={{ fontSize: 9, color: C.accentFg, marginTop: 1 }}>{dayTasks.length}</ThemedText>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ─── Task item ────────────────────────────────────────────────────────────────

function TaskItem({ task, orgId }: { task: Task; orgId: string }) {
  const C      = useColors();
  const toggle = useToggleTask(orgId);
  const del    = useDeleteTask(orgId);
  const color  = PRIORITY_COLOR[task.priority];

  function handleDelete() {
    Alert.alert('Supprimer', `Supprimer "${task.title}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try { await del.mutateAsync(task.id); } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
      }},
    ]);
  }

  return (
    <View style={[s.taskItem, { backgroundColor: C.surface, borderColor: C.border, opacity: task.is_completed ? 0.6 : 1 }]}>
      <TouchableOpacity
        style={[s.taskCheck, {
          borderColor: task.is_completed ? C.success : toggle.isPending ? C.accent : C.border,
          backgroundColor: task.is_completed ? C.success : 'transparent',
        }]}
        onPress={() => toggle.mutate(task.id)}
        disabled={toggle.isPending}
        activeOpacity={0.7}>
        {toggle.isPending
          ? <ActivityIndicator size={10} color={C.accent} />
          : task.is_completed
          ? <Ionicons name="checkmark" size={12} color="#fff" />
          : null
        }
      </TouchableOpacity>

      <View style={{ flex: 1, gap: 3 }}>
        <ThemedText style={[s.taskTitle, { color: C.text, textDecorationLine: task.is_completed ? 'line-through' : 'none' }]}>
          {task.title}
        </ThemedText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <View style={[s.priorityBadge, { backgroundColor: color + '18' }]}>
            <View style={[s.priorityDot, { backgroundColor: color }]} />
            <ThemedText style={{ fontSize: 10, color, fontWeight: '700' }}>{PRIORITY_LABEL[task.priority]}</ThemedText>
          </View>
          {task.due_date && (
            <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
              {new Date(task.due_date.slice(0, 10) + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
              {task.due_time && ` · ${task.due_time.slice(0, 5)}`}
            </ThemedText>
          )}
          {task.category && (
            <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>#{task.category}</ThemedText>
          )}
        </View>
        {task.description && (
          <ThemedText style={{ fontSize: 12, color: C.textSecondary }} numberOfLines={1}>{task.description}</ThemedText>
        )}
      </View>

      <TouchableOpacity onPress={handleDelete} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
        <Ionicons name="ellipsis-vertical" size={16} color={C.textTertiary} />
      </TouchableOpacity>
    </View>
  );
}

// ─── Create task modal ────────────────────────────────────────────────────────

function CreateTaskModal({ visible, onClose, orgId, initialDate }: {
  visible: boolean; onClose: () => void; orgId: string; initialDate?: string;
}) {
  const C      = useColors();
  const create = useCreateTask(orgId);
  const [title, setTitle]       = useState('');
  const [description, setDesc]  = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState<Date | null>(
    initialDate ? new Date(initialDate) : null
  );
  const [dueTime, setDueTime] = useState<Date | null>(null);

  async function handleCreate() {
    if (!title.trim()) { Alert.alert('Titre requis'); return; }
    try {
      await create.mutateAsync({
        title: title.trim(), description: description.trim() || undefined,
        priority,
        due_date: dueDate ? dueDate.toISOString().slice(0, 10) : undefined,
        due_time: dueTime ? `${String(dueTime.getHours()).padStart(2,'0')}:${String(dueTime.getMinutes()).padStart(2,'0')}` : undefined,
      });
      onClose(); setTitle(''); setDesc(''); setDueDate(null); setDueTime(null);
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView withKeyboard>
        <View style={[s.mHead, { borderBottomColor: C.border }]}>
          <TouchableOpacity onPress={onClose}><Ionicons name="chevron-back" size={24} color={C.accent} /></TouchableOpacity>
          <ThemedText style={{ fontSize: 17, fontWeight: '700', color: C.text }}>Nouvelle tâche</ThemedText>
          <View style={{ width: 24 }} />
        </View>
        <ScrollView contentContainerStyle={s.mBody} keyboardShouldPersistTaps="handled">
          <AuthInput label="Titre" placeholder="Que dois-tu faire ?" value={title} onChangeText={setTitle} autoCapitalize="sentences" />
          <AuthInput label="Description (optionnel)" placeholder="Plus de détails..." value={description} onChangeText={setDesc} multiline />

          <View style={{ gap: 8 }}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Priorité</ThemedText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {PRIORITIES.map((p) => (
                <TouchableOpacity key={p.value} activeOpacity={0.75}
                  style={[s.chip, { borderColor: priority === p.value ? PRIORITY_COLOR[p.value] : C.border, backgroundColor: priority === p.value ? PRIORITY_COLOR[p.value] + '15' : C.surface }]}
                  onPress={() => setPriority(p.value)}>
                  <ThemedText style={{ fontSize: 13, color: priority === p.value ? PRIORITY_COLOR[p.value] : C.textSecondary, fontWeight: priority === p.value ? '700' : '500' }}>
                    {p.label}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <DatePicker label="Date d'échéance (optionnel)" value={dueDate} onChange={setDueDate} mode="date" nullable />
          <DatePicker label="Heure (optionnel)" value={dueTime} onChange={setDueTime} mode="time" nullable />

          <AuthButton title="Ajouter la tâche" onPress={handleCreate} loading={create.isPending} />
        </ScrollView>
      </ModalView>
    </Modal>
  );
}

// ─── Main tabs ────────────────────────────────────────────────────────────────

const AGENDA_TABS = [
  { key: 'tasks',    label: 'Tâches',    icon: 'checkmark-circle-outline' },
  { key: 'calendar', label: 'Calendrier', icon: 'calendar-outline' },
] as const;

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgendaScreen() {
  const C = useColors();
  const [tab, setTab]                 = useState<'tasks' | 'calendar'>('tasks');
  const [showCompleted, setShowCompleted] = useState(false);
  const [showCreate, setShowCreate]   = useState(false);
  const [showOrgSwitcher, setShowOrgSwitcher] = useState(false);
  const [selectedDate, setSelectedDate]   = useState(new Date());
  const [selectedTask, setSelectedTask]   = useState<Task | null>(null);
  const [refreshing, setRefreshing]   = useState(false);
  const qc = useQueryClient();

  const { data: orgs = [] }   = useOrganisations();
  const { selectedOrgId, setSelectedOrgId } = useOrgStore();

  // Initialiser l'org sélectionnée si pas encore fait (cas arrivée directe sur l'onglet)
  useEffect(() => {
    if (!selectedOrgId && orgs.length > 0) setSelectedOrgId(orgs[0].id);
  }, [orgs, selectedOrgId, setSelectedOrgId]);

  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];

  const { data: tasks = [], isLoading }      = useTasks(currentOrg?.id, false);
  const { data: completedTasks = [] }        = useTasks(currentOrg?.id, true);
  const { data: invitations = [] }           = useMyInvitations();
  const acceptInvitation                     = useAcceptInvitation();

  // Déduplication par ID (évite les doublons lors des transitions de statut)
  const allTasks = Array.from(
    new Map([...tasks, ...completedTasks].map((t) => [t.id, t])).values()
  );
  const todayStr     = new Date().toISOString().slice(0, 10);
  const todayTasks   = tasks.filter((t) => t.due_date?.slice(0, 10) === todayStr);
  const overdueTasks = tasks.filter((t) => t.due_date && t.due_date.slice(0, 10) < todayStr);

  // Map date → tâches — normalise due_date à YYYY-MM-DD (Laravel renvoie parfois une datetime complète)
  const tasksByDate = new Map<string, Task[]>();
  allTasks.forEach((t) => {
    if (!t.due_date) return;
    const dateKey = t.due_date.slice(0, 10); // garder seulement YYYY-MM-DD
    const existing = tasksByDate.get(dateKey) ?? [];
    tasksByDate.set(dateKey, [...existing, t]);
  });

  // Tasks for selected date
  const selectedDateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
  const selectedDayTasks = tasksByDate.get(selectedDateStr) ?? [];

  // toggle pour le calendrier tab (partagé)
  const toggle = useToggleTask(currentOrg?.id ?? '');

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['tasks', currentOrg?.id, false] }),
      qc.invalidateQueries({ queryKey: ['tasks', currentOrg?.id, true] }),
      qc.invalidateQueries({ queryKey: ['my-invitations'] }),
    ]);
    setRefreshing(false);
  }, [qc, currentOrg?.id]);

  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: C.background }]} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={[s.header, { borderBottomColor: C.border }]}>
        <View style={{ flex: 1 }}>
          <ThemedText style={{ fontSize: 26, fontWeight: '800', color: C.text, letterSpacing: -0.5 }}>Mon Agenda</ThemedText>
          {/* Org sélectionnée — debug + navigation */}
          {currentOrg && (
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 }}
              onPress={() => setShowOrgSwitcher(true)}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.accent }} />
              <ThemedText style={{ fontSize: 12, color: C.textSecondary, fontWeight: '600' }}>
                {currentOrg.name}
              </ThemedText>
              <Ionicons name="chevron-down" size={11} color={C.textSecondary} />
            </TouchableOpacity>
          )}
          {overdueTasks.length > 0 && (
            <ThemedText style={{ fontSize: 11, color: C.danger, fontWeight: '600', marginTop: 2 }}>
              ⚠ {overdueTasks.length} en retard
            </ThemedText>
          )}
        </View>
        <TouchableOpacity style={[{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent }]} onPress={() => setShowCreate(true)}>
          <Ionicons name="add" size={20} color={C.accentFg} />
        </TouchableOpacity>
      </View>

      {/* Sub-tabs */}
      <View style={[s.subTabs, { backgroundColor: C.surface, borderBottomColor: C.border }]}>
        {AGENDA_TABS.map((t) => (
          <TouchableOpacity key={t.key} style={[s.subTab, tab === t.key && { borderBottomColor: C.accent, borderBottomWidth: 2 }]}
            onPress={() => setTab(t.key)} activeOpacity={0.75}>
            <Ionicons name={t.icon} size={15} color={tab === t.key ? C.accent : C.textSecondary} />
            <ThemedText style={{ fontSize: 13, fontWeight: '600', color: tab === t.key ? C.accent : C.textSecondary }}>{t.label}</ThemedText>
          </TouchableOpacity>
        ))}
      </View>

      {/* ─── TÂCHES tab ─────────────────────────────────────────────────────── */}
      {tab === 'tasks' && (
        <ScrollView
          contentContainerStyle={{ padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.six }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} colors={[C.accent]} />}>

          {/* Invitations en attente */}
          {invitations.length > 0 && (
            <View style={{ gap: 8 }}>
              <ThemedText style={{ fontSize: 12, fontWeight: '700', color: C.info, letterSpacing: 0.5 }}>
                INVITATIONS ({invitations.length})
              </ThemedText>
              {invitations.map((inv) => (
                <View key={inv.id} style={[s.invCard, { backgroundColor: C.info + '10', borderColor: C.info + '30' }]}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <ThemedText style={{ fontWeight: '700', color: C.text, fontSize: 14 }}>
                      {inv.group_name}
                    </ThemedText>
                    <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>
                      {inv.group_type} · {inv.org_name} · {inv.amount && inv.currency
                        ? `${(inv.amount / 100).toLocaleString('fr-FR')} ${inv.currency}/${inv.period}`
                        : ''}
                    </ThemedText>
                  </View>
                  <TouchableOpacity
                    style={[{ backgroundColor: C.info, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 }]}
                    onPress={async () => {
                      try {
                        await acceptInvitation.mutateAsync(inv.id);
                        Alert.alert('✓', `Vous avez rejoint "${inv.group_name}"`);
                      } catch {}
                    }}
                    disabled={acceptInvitation.isPending}
                    activeOpacity={0.8}>
                    <ThemedText style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                      {acceptInvitation.isPending ? '...' : 'Accepter'}
                    </ThemedText>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Today summary */}
          {todayTasks.length > 0 && (
            <View style={[s.todayBanner, { backgroundColor: C.accent + '12', borderColor: C.accent + '30' }]}>
              <Ionicons name="today-outline" size={16} color={C.accent} />
              <ThemedText style={{ fontSize: 13, color: C.accent, fontWeight: '600' }}>
                {todayTasks.length} tâche{todayTasks.length > 1 ? 's' : ''} aujourd'hui
              </ThemedText>
            </View>
          )}

          {/* Overdue */}
          {overdueTasks.length > 0 && (
            <View style={{ gap: 6 }}>
              <ThemedText style={{ fontSize: 12, fontWeight: '700', color: C.danger, letterSpacing: 0.5 }}>EN RETARD</ThemedText>
              {overdueTasks.map((t) => <TaskItem key={t.id} task={t} orgId={currentOrg?.id ?? ''} />)}
            </View>
          )}

          {/* Pending tasks */}
          {isLoading ? [1,2,3].map((i) => (
            <View key={i} style={[s.taskItem, { backgroundColor: C.surface, borderColor: C.border }]}>
              <Skeleton width={22} height={22} borderRadius={6} />
              <View style={{ flex: 1, gap: 6 }}><Skeleton width="70%" height={13} /><Skeleton width="40%" height={10} /></View>
            </View>
          )) : tasks.filter((t) => !overdueTasks.includes(t)).length === 0 && !isLoading ? (
            <View style={{ alignItems: 'center', paddingVertical: Spacing.four, gap: Spacing.two }}>
              <Ionicons name="checkmark-done-circle-outline" size={44} color={C.textSecondary} />
              <ThemedText style={{ color: C.textSecondary }}>Toutes les tâches sont à jour !</ThemedText>
            </View>
          ) : (
            <View style={{ gap: 6 }}>
              <ThemedText style={{ fontSize: 12, fontWeight: '700', color: C.textSecondary, letterSpacing: 0.5 }}>À FAIRE</ThemedText>
              {tasks.filter((t) => !overdueTasks.includes(t)).map((t) => (
                <TaskItem key={t.id} task={t} orgId={currentOrg?.id ?? ''} />
              ))}
            </View>
          )}

          {/* Completed toggle */}
          <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}
            onPress={() => setShowCompleted(!showCompleted)}>
            <Ionicons name={showCompleted ? 'chevron-down' : 'chevron-forward'} size={14} color={C.textSecondary} />
            <ThemedText style={{ fontSize: 12, color: C.textSecondary, fontWeight: '600' }}>
              {completedTasks.length} tâche{completedTasks.length > 1 ? 's' : ''} terminée{completedTasks.length > 1 ? 's' : ''}
            </ThemedText>
          </TouchableOpacity>

          {showCompleted && completedTasks.map((t) => (
            <TaskItem key={t.id} task={t} orgId={currentOrg?.id ?? ''} />
          ))}
        </ScrollView>
      )}

      {/* ─── CALENDRIER tab ─────────────────────────────────────────────────── */}
      {tab === 'calendar' && (
        <ScrollView
          contentContainerStyle={{ padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.six }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} colors={[C.accent]} />}>
          <MiniCalendar selectedDate={selectedDate} onSelect={setSelectedDate} tasksByDate={tasksByDate} />

          {/* Tâches pour le jour sélectionné */}
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <ThemedText style={{ fontSize: 15, fontWeight: '700', color: C.text }}>
                  {selectedDate.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                </ThemedText>
                {selectedDayTasks.length > 0 && (
                  <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
                    {selectedDayTasks.length} tâche{selectedDayTasks.length > 1 ? 's' : ''}
                  </ThemedText>
                )}
              </View>
              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: C.accent + '15', borderWidth: 1, borderColor: C.accent + '40' }}
                onPress={() => setShowCreate(true)}>
                <Ionicons name="add" size={14} color={C.accent} />
                <ThemedText style={{ color: C.accent, fontWeight: '700', fontSize: 12 }}>Ajouter</ThemedText>
              </TouchableOpacity>
            </View>

            {selectedDayTasks.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: Spacing.three, gap: 6 }}>
                <Ionicons name="calendar-outline" size={28} color={C.textSecondary} />
                <ThemedText style={{ color: C.textSecondary, fontSize: 13 }}>
                  Aucune tâche le {selectedDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                </ThemedText>
                <ThemedText style={{ color: C.textSecondary, fontSize: 11 }}>
                  Sélectionne un point vert sur le calendrier ou appuie sur +
                </ThemedText>
              </View>
            ) : (
              selectedDayTasks.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[s.taskItem, { backgroundColor: C.surface, borderColor: C.border }]}
                  onPress={() => setSelectedTask(t)}
                  activeOpacity={0.75}>
                  <TouchableOpacity
                    style={[s.taskCheck, {
                      borderColor: t.is_completed ? C.success : toggle.isPending ? C.accent : C.border,
                      backgroundColor: t.is_completed ? C.success : 'transparent',
                    }]}
                    onPress={(e) => { e.stopPropagation?.(); toggle.mutate(t.id); }}
                    disabled={toggle.isPending}
                    activeOpacity={0.7}>
                    {toggle.isPending
                      ? <ActivityIndicator size={10} color={C.accent} />
                      : t.is_completed ? <Ionicons name="checkmark" size={12} color="#fff" />
                      : null}
                  </TouchableOpacity>
                  <View style={{ flex: 1, gap: 3 }}>
                    <ThemedText style={[s.taskTitle, { color: C.text, textDecorationLine: t.is_completed ? 'line-through' : 'none' }]}>
                      {t.title}
                    </ThemedText>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={[s.priorityBadge, { backgroundColor: PRIORITY_COLOR[t.priority] + '18' }]}>
                        <View style={[s.priorityDot, { backgroundColor: PRIORITY_COLOR[t.priority] }]} />
                        <ThemedText style={{ fontSize: 10, color: PRIORITY_COLOR[t.priority], fontWeight: '700' }}>{PRIORITY_LABEL[t.priority]}</ThemedText>
                      </View>
                      {t.due_time && (
                        <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>🕐 {t.due_time.slice(0, 5)}</ThemedText>
                      )}
                    </View>
                    {t.description && <ThemedText style={{ fontSize: 11, color: C.textSecondary }} numberOfLines={1}>{t.description}</ThemedText>}
                  </View>
                  <Ionicons name="chevron-forward" size={14} color={C.textTertiary} />
                </TouchableOpacity>
              ))
            )}
          </View>

          {/* Toutes les tâches avec date (si aucune sélection) */}
          {allTasks.filter(t => t.due_date && !t.is_completed).length > 0 && selectedDayTasks.length === 0 && (
            <View style={{ gap: 8 }}>
              <ThemedText style={{ fontSize: 12, fontWeight: '700', color: C.textSecondary, letterSpacing: 0.5 }}>
                TOUTES LES ÉCHÉANCES
              </ThemedText>
              {allTasks
                .filter(t => t.due_date && !t.is_completed)
                .sort((a, b) => (a.due_date?.slice(0, 10) ?? '').localeCompare(b.due_date?.slice(0, 10) ?? ''))
                .map((t) => (
                  <TouchableOpacity
                    key={t.id}
                    style={[s.taskItem, { backgroundColor: C.surface, borderColor: C.border }]}
                    onPress={() => { setSelectedTask(t); if (t.due_date) setSelectedDate(new Date(t.due_date.slice(0, 10) + 'T00:00:00')); }}
                    activeOpacity={0.75}>
                    <View style={[s.taskCheck, { borderColor: PRIORITY_COLOR[t.priority], backgroundColor: 'transparent' }]}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: PRIORITY_COLOR[t.priority] }} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <ThemedText style={[s.taskTitle, { color: C.text, fontSize: 13 }]}>{t.title}</ThemedText>
                      <ThemedText style={{ fontSize: 11, color: t.due_date!.slice(0, 10) < new Date().toISOString().slice(0, 10) ? C.danger : C.textSecondary }}>
                        {t.due_date!.slice(0, 10) < new Date().toISOString().slice(0, 10) ? '⚠ En retard · ' : ''}
                        {new Date(t.due_date!.slice(0, 10) + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}
                      </ThemedText>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color={C.textTertiary} />
                  </TouchableOpacity>
                ))
              }
            </View>
          )}
        </ScrollView>
      )}

      {currentOrg && (
        <CreateTaskModal
          visible={showCreate}
          onClose={() => setShowCreate(false)}
          orgId={currentOrg.id}
          initialDate={tab === 'calendar' ? selectedDateStr : undefined}
        />
      )}

      <OrgSwitcher
        visible={showOrgSwitcher}
        organisations={orgs}
        onClose={() => setShowOrgSwitcher(false)}
      />

      {/* Modal détail tâche */}
      {selectedTask && (
        <Modal visible animationType="slide" onRequestClose={() => setSelectedTask(null)}>
          <ModalView>
            <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1, borderBottomColor: C.border }]}>
              <TouchableOpacity onPress={() => setSelectedTask(null)}>
                <Ionicons name="chevron-back" size={24} color={C.accent} />
              </TouchableOpacity>
              <ThemedText style={{ fontSize: 17, fontWeight: '700', color: C.text }}>Détail</ThemedText>
              <TouchableOpacity onPress={() => { toggle.mutate(selectedTask.id); setSelectedTask(null); }}>
                <ThemedText style={{ color: selectedTask.is_completed ? C.textSecondary : C.success, fontWeight: '700' }}>
                  {selectedTask.is_completed ? 'Réouvrir' : 'Terminer'}
                </ThemedText>
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: Spacing.four, gap: Spacing.three }}>
              <View style={{ gap: 4 }}>
                <ThemedText style={{ fontSize: 22, fontWeight: '800', color: C.text }}>{selectedTask.title}</ThemedText>
                <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, alignSelf: 'flex-start', backgroundColor: PRIORITY_COLOR[selectedTask.priority] + '18' }]}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: PRIORITY_COLOR[selectedTask.priority] }} />
                  <ThemedText style={{ fontSize: 12, color: PRIORITY_COLOR[selectedTask.priority], fontWeight: '700' }}>
                    {PRIORITY_LABEL[selectedTask.priority]}
                  </ThemedText>
                </View>
              </View>
              {selectedTask.description && (
                <View style={[{ backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: Spacing.three }]}>
                  <ThemedText style={{ color: C.textSecondary, fontSize: 12, marginBottom: 4 }}>Description</ThemedText>
                  <ThemedText style={{ color: C.text, lineHeight: 22 }}>{selectedTask.description}</ThemedText>
                </View>
              )}
              {(selectedTask.due_date || selectedTask.due_time) && (
                <View style={[{ backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: Spacing.three, flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
                  <Ionicons name="calendar-outline" size={20} color={C.accent} />
                  <View>
                    {selectedTask.due_date && (
                      <ThemedText style={{ color: C.text, fontWeight: '600' }}>
                        {new Date(selectedTask.due_date + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                      </ThemedText>
                    )}
                    {selectedTask.due_time && (
                      <ThemedText style={{ color: C.textSecondary, fontSize: 13 }}>🕐 {selectedTask.due_time.slice(0, 5)}</ThemedText>
                    )}
                  </View>
                </View>
              )}
              <View style={[{ borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: Spacing.three, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: selectedTask.is_completed ? C.success + '12' : C.surface }]}>
                <Ionicons name={selectedTask.is_completed ? 'checkmark-circle' : 'time-outline'} size={20} color={selectedTask.is_completed ? C.success : C.textSecondary} />
                <ThemedText style={{ color: selectedTask.is_completed ? C.success : C.textSecondary, fontWeight: '600' }}>
                  {selectedTask.is_completed ? 'Tâche terminée' : 'En attente'}
                </ThemedText>
              </View>
            </ScrollView>
          </ModalView>
        </Modal>
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const cal = StyleSheet.create({
  wrap:      { borderRadius: 16, borderWidth: 1, padding: Spacing.three },
  header:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  navBtn:    { padding: 4 },
  monthLabel:{ fontSize: 15, fontWeight: '700' },
  daysRow:   { flexDirection: 'row', marginBottom: 6 },
  dayLabel:  { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '600' },
  grid:      { flexDirection: 'row', flexWrap: 'wrap' },
  cell:      { width: '14.28%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', gap: 1 },
  dayNum:    { fontSize: 14 },
  taskDot:   { width: 4, height: 4, borderRadius: 2 },
});

const s = StyleSheet.create({
  header:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: StyleSheet.hairlineWidth },
  subTabs:   { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.two },
  subTab:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11 },
  todayBanner:{ flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 10, borderWidth: 1 },
  taskItem:  { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 14, borderWidth: 1, padding: 12 },
  taskCheck: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1, flexShrink: 0 },
  taskTitle: { fontSize: 14, fontWeight: '600', lineHeight: 19 },
  priorityBadge:{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  priorityDot:  { width: 6, height: 6, borderRadius: 3 },
  invCard:   { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1, padding: 12 },
  mHead:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1 },
  mBody:     { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five },
  chip:      { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1 },
});

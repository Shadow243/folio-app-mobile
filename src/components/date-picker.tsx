import RNDateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';

interface DatePickerProps {
  label?: string;
  value: Date | null;
  onChange: (date: Date | null) => void;
  mode?: 'date' | 'time' | 'datetime';
  placeholder?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  nullable?: boolean;
}

function formatDate(date: Date, mode: 'date' | 'time' | 'datetime'): string {
  if (mode === 'time') {
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  if (mode === 'datetime') {
    return `${date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })} · ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
  }
  return date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
}

export function DatePicker({
  label, value, onChange, mode = 'date',
  placeholder = 'Choisir une date', minimumDate, maximumDate, nullable = false,
}: DatePickerProps) {
  const C = useColors();
  const [show, setShow] = useState(false);
  const [tempDate, setTempDate] = useState<Date>(value ?? new Date());

  const icon: keyof typeof Ionicons.glyphMap =
    mode === 'time' ? 'time-outline' :
    mode === 'datetime' ? 'calendar-number-outline' :
    'calendar-outline';

  // iOS: show inline modal, Android: show native dialog directly
  function openPicker() {
    setTempDate(value ?? new Date());
    setShow(true);
  }

  function handleAndroidChange(_: any, selected?: Date) {
    setShow(false);
    if (selected) onChange(selected);
  }

  function handleIOSChange(_: any, selected?: Date) {
    if (selected) setTempDate(selected);
  }

  function confirmIOS() {
    setShow(false);
    onChange(tempDate);
  }

  function clearDate() {
    onChange(null);
  }

  return (
    <View style={s.wrapper}>
      {label && <ThemedText type="small" style={[s.label, { color: C.textSecondary }]}>{label}</ThemedText>}

      <TouchableOpacity
        style={[s.trigger, { backgroundColor: C.surface, borderColor: C.border }]}
        onPress={openPicker}
        activeOpacity={0.75}>
        <Ionicons name={icon} size={18} color={value ? C.accent : C.textSecondary} />
        <ThemedText style={[s.triggerText, { color: value ? C.text : C.textTertiary }]}>
          {value ? formatDate(value, mode) : placeholder}
        </ThemedText>
        {nullable && value && (
          <TouchableOpacity onPress={clearDate} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={16} color={C.textSecondary} />
          </TouchableOpacity>
        )}
      </TouchableOpacity>

      {/* Android: direct picker */}
      {show && Platform.OS === 'android' && (
        <RNDateTimePicker
          value={tempDate}
          mode={mode === 'datetime' ? 'date' : mode}
          display="default"
          onChange={handleAndroidChange}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
        />
      )}

      {/* iOS: modal with confirm */}
      {show && Platform.OS === 'ios' && (
        <Modal transparent animationType="slide" visible={show} onRequestClose={() => setShow(false)}>
          <TouchableOpacity style={s.iosOverlay} activeOpacity={1} onPress={() => setShow(false)} />
          <View style={[s.iosSheet, { backgroundColor: C.surface, borderTopColor: C.border }]}>
            <View style={[s.iosHeader, { borderBottomColor: C.border }]}>
              <TouchableOpacity onPress={() => setShow(false)}>
                <ThemedText style={{ color: C.textSecondary, fontSize: 15 }}>Annuler</ThemedText>
              </TouchableOpacity>
              <ThemedText style={{ fontSize: 16, fontWeight: '700', color: C.text }}>
                {label ?? (mode === 'time' ? 'Heure' : 'Date')}
              </ThemedText>
              <TouchableOpacity onPress={confirmIOS}>
                <ThemedText style={{ color: C.accent, fontSize: 15, fontWeight: '700' }}>OK</ThemedText>
              </TouchableOpacity>
            </View>
            <RNDateTimePicker
              value={tempDate}
              mode={mode}
              display="spinner"
              onChange={handleIOSChange}
              minimumDate={minimumDate}
              maximumDate={maximumDate}
              locale="fr-FR"
              style={{ height: 200 }}
            />
          </View>
        </Modal>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: { gap: 6 },
  label:   { marginLeft: 2 },
  trigger: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderRadius: 14, borderWidth: 1,
    paddingHorizontal: Spacing.three, paddingVertical: Spacing.three,
  },
  triggerText: { flex: 1, fontSize: 16 },

  // iOS modal
  iosOverlay: { flex: 1, backgroundColor: '#00000040' },
  iosSheet:   { borderTopWidth: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' },
  iosHeader:  {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.four, paddingVertical: Spacing.three,
    borderBottomWidth: 1,
  },
});

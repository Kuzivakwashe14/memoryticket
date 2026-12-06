import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { DraggableBottomSheet } from '@/components/DraggableBottomSheet';
import { PressableScale } from '@/components/PressableScale';
import { useAppTheme } from '@/theme/ThemeContext';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

export interface AddMemorySheetProps {
  visible: boolean;
  onClose: () => void;
  onSelectSource: (source: 'camera' | 'gallery') => void;
}

export function AddMemorySheet({
  visible,
  onClose,
  onSelectSource,
}: AddMemorySheetProps) {
  const { palette } = useAppTheme();

  const handleSelect = (source: 'camera' | 'gallery') => {
    onSelectSource(source);
  };

  return (
    <DraggableBottomSheet
      visible={visible}
      onClose={onClose}
      backdropAccessibilityLabel="Close add memory sheet"
    >
      <View style={styles.headerBlock}>
        <Text style={[styles.sheetTitle, { color: palette.text }]}>
          Add Memory
        </Text>
        <Text style={[styles.sheetSubtitle, { color: palette.textMuted }]}>
          Frame a photo as a collectible ticket stub
        </Text>
      </View>

      <View style={styles.sheetActions}>
        <PressableScale
          scaleTo={0.98}
          onPress={() => handleSelect('camera')}
          accessibilityRole="button"
          accessibilityLabel="Take Photo"
          style={({ pressed }) => [
            styles.sheetOption,
            {
              backgroundColor: pressed
                ? palette.surfaceElevated
                : palette.surfaceSubtle,
            },
          ]}
        >
          <View
            style={[
              styles.sheetOptionIcon,
              { backgroundColor: palette.surfaceElevated },
            ]}
          >
            <Ionicons name="camera-outline" size={22} color={palette.text} />
          </View>
          <View style={styles.sheetOptionBody}>
            <Text style={[styles.sheetOptionTitle, { color: palette.text }]}>
              Take Photo
            </Text>
            <Text style={[styles.sheetOptionSub, { color: palette.textMuted }]}>
              Capture a moment right now with your camera
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={palette.textMuted}
          />
        </PressableScale>

        <PressableScale
          scaleTo={0.98}
          onPress={() => handleSelect('gallery')}
          accessibilityRole="button"
          accessibilityLabel="Choose from Gallery"
          style={({ pressed }) => [
            styles.sheetOption,
            {
              backgroundColor: pressed
                ? palette.surfaceElevated
                : palette.surfaceSubtle,
            },
          ]}
        >
          <View
            style={[
              styles.sheetOptionIcon,
              { backgroundColor: palette.surfaceElevated },
            ]}
          >
            <Ionicons name="images-outline" size={22} color={palette.text} />
          </View>
          <View style={styles.sheetOptionBody}>
            <Text style={[styles.sheetOptionTitle, { color: palette.text }]}>
              Choose from Gallery
            </Text>
            <Text style={[styles.sheetOptionSub, { color: palette.textMuted }]}>
              Reads photo date & location automatically
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={palette.textMuted}
          />
        </PressableScale>
      </View>
    </DraggableBottomSheet>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    marginBottom: SPACING.lg,
    gap: 3,
  },
  sheetTitle: {
    ...TYPOGRAPHY.headline,
  },
  sheetSubtitle: {
    ...TYPOGRAPHY.caption,
    fontSize: 13.5,
  },
  sheetActions: {
    gap: SPACING.md,
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md + 2,
    minHeight: 72,
    borderRadius: RADIUS.xl - 4,
  },
  sheetOptionIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sheetOptionBody: {
    flex: 1,
    gap: 2,
  },
  sheetOptionTitle: {
    ...TYPOGRAPHY.bodyStrong,
  },
  sheetOptionSub: {
    ...TYPOGRAPHY.caption,
  },
});

export default AddMemorySheet;

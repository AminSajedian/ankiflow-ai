import { ThemedText } from "@/components/ThemedText";
import { useThemeColor } from "@/hooks/useThemeColor";
import { useAnkiContext } from "@/providers/AnkiProvider";
import { Ionicons } from '@expo/vector-icons';
import { Link, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Animated, FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Note interface with creation date
interface Note {
  id: number;
  preview: string; // Just the preview text we need to display
  created: number; // Creation timestamp
  createdDate: string; // Formatted creation date for display
}

export default function NoteList() {
  const { deck } = useLocalSearchParams<{ deck: string }>();
  const { getNotes, getNotesFieldsBatch } = useAnkiContext(); // Added getNotesFieldsBatch
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const { bottom: bottomInset } = useSafeAreaInsets();
  const textColor = useThemeColor({}, "text");
  const backgroundColor = useThemeColor({}, "background");
  const tint = useThemeColor({}, 'tint');
  const cardBg = useThemeColor({ light: '#fff', dark: '#111' }, 'background');
  const cardPressedBg = useThemeColor({ light: '#f7f7f7', dark: '#222' }, 'background');

  // For fade-in animation of cards
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    async function loadNotes() {
      if (!deck) return;
      setLoading(true);
      try {
        // getNotes returns number[] (IDs only)
        const noteIds = await getNotes(deck);
        // Batch fetch all note fields at once (now includes creation info)
        const notesWithInfo = await getNotesFieldsBatch(noteIds);

        // Compose notes with previews and creation dates
        const notesWithPreviews = notesWithInfo.map((noteInfo) => {
          const fields = noteInfo.fields;
          const firstFieldValue = Object.values(fields)[0]?.value || "Empty note";
          const preview = firstFieldValue.substring(0, 100) +
            (firstFieldValue.length > 100 ? "..." : "");
          
          // Format the creation date
          const createdDate = new Date(noteInfo.created * 1000).toLocaleDateString();
          
          return {
            id: noteInfo.noteId,
            preview,
            created: noteInfo.created,
            createdDate
          };
        });

        // Sort notes by creation date (newest first)
        notesWithPreviews.sort((a, b) => b.created - a.created);

        setNotes(notesWithPreviews);
      } finally {
        setLoading(false);
      }
    }
    loadNotes();

    // Start fade-in animation when component mounts
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, [deck, getNotes, getNotesFieldsBatch, fadeAnim]);

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor }]}>
        <ActivityIndicator size="large" color={tint} />
      </View>
    );
  }

  const filterNotes = (notes: Note[], query: string) => {
    if (!query.trim()) return notes;
    const lowercaseQuery = query.toLowerCase();
    return notes.filter(note =>
      note.preview.toLowerCase().includes(lowercaseQuery)
    );
  };

  const filteredNotes = filterNotes(notes, searchQuery);

  return (
    <View style={[styles.container]}>
      {/* Header with deck name and stats */}
      <View style={styles.header}>
        <ThemedText style={styles.headerTitle}>
          {deck}
          <ThemedText style={styles.notesCountText}> • {notes.length} notes</ThemedText>
        </ThemedText>
        <ThemedText style={[styles.sortInfo, { color: textColor + "80" }]}>
          Sorted by creation date (newest first)
        </ThemedText>
      </View>

      <View style={[styles.searchContainer]}>
        <View style={[styles.searchInputWrapper, { backgroundColor: backgroundColor }]}>
          <Ionicons name="search" size={20} color={textColor + "80"} style={styles.searchIcon} />
          <TextInput
            style={[
              styles.searchInput,
              { color: textColor }
            ]}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search notes..."
            placeholderTextColor={textColor + "60"}
          />
          {searchQuery.length > 0 && (
            <Pressable
              style={styles.clearButton}
              onPress={() => setSearchQuery('')}
            >
              <Ionicons name="close-circle" size={20} color={textColor + "80"} />
            </Pressable>
          )}
        </View>
      </View>

      {filteredNotes.length === 0 ? (
        <View style={styles.emptyState}>
          <ThemedText style={styles.emptyStateText}>
            {searchQuery ? "No matching notes found" : "No notes in this deck"}
          </ThemedText>
        </View>
      ) : (
        <FlatList
          data={filteredNotes}
          contentContainerStyle={{ paddingBottom: bottomInset }}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <Link
              href={{
                pathname: "/decks/[deck]/[noteId]",
                params: { deck, noteId: item.id.toString() },
              }}
              asChild
            >
              <Pressable>
                {({ pressed }) => (
                  <View style={[
                    styles.noteItem,
                    { backgroundColor: pressed ? cardPressedBg : cardBg }, // changed
                    pressed && styles.noteItemPressed
                  ]}>
                    <View style={styles.noteContent}>
                      <ThemedText style={[styles.notePreview, { color: textColor }]}>
                        {item.preview}
                      </ThemedText>
                      {/* <ThemedText style={[styles.noteDate, { color: textColor + "80" }]}>
                        Created: {item.createdDate}
                      </ThemedText> */}
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={textColor + "60"} />
                  </View>
                )}
              </Pressable>
            </Link>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    // backgroundColor removed; provided via inline/theme
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    // marginBottom: 4,
  },
  notesCountText: {
    fontSize: 16,
    opacity: 0.7,
  },
  sortInfo: {
    fontSize: 12,
    marginTop: 4,
    opacity: 0.6,
  },
  deckInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  deckCount: {
    fontSize: 16,
  },
  separator: {
    width: 8,
    height: 16,
    // color removed; use theme tint inline if needed
    marginHorizontal: 8,
  },
  deckName: {
    fontSize: 16,
    opacity: 0.7,
  },
  searchContainer: {
    marginHorizontal: 16,
    marginTop: 6,
    marginBottom: 12,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    // backgroundColor removed; use inline theme-aware color
    borderRadius: 24,
    paddingHorizontal: 12,
    height: 48,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  clearButton: {
    padding: 4,
  },
  noteItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    // borderBottomColor removed; use inline theme-aware color
    // backgroundColor removed; use inline theme-aware color
    marginBottom: 1,
  },
  noteItemPressed: {
    // backgroundColor removed; use inline theme-aware override when pressed
  },
  notePreview: {
    fontSize: 16,
    marginBottom: 4,
  },
  noteContent: {
    flex: 1,
    marginRight: 8,
  },
  noteDate: {
    fontSize: 12,
    opacity: 0.7,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyStateText: {
    fontSize: 16,
    opacity: 0.6,
    textAlign: 'center',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    // backgroundColor removed; provided inline when used
  },
});
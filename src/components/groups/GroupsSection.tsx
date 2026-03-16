import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  Share,
  useColorScheme,
} from 'react-native';
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useStore, type DBParkingGroup, type DBGroupMember } from '../../lib/store';
import { Colors, Typography, Spacing, BorderRadius, Glass, Springs, TabColors } from '../../constants/theme';
import { GlassCard } from '../ui/GlassCard';

// ── Types ────────────────────────────────────────────

interface GroupWithMeta {
  group: DBParkingGroup;
  role: DBGroupMember['role'];
  memberCount: number;
}

// ── Main Component ───────────────────────────────────

export function GroupsSection() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const glass = isDark ? Glass.dark : Glass.light;

  const session = useStore((s) => s.session);
  const groups = useStore((s) => s.groups);
  const setGroups = useStore((s) => s.setGroups);

  const [groupsWithMeta, setGroupsWithMeta] = useState<GroupWithMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedGroupMeta, setSelectedGroupMeta] = useState<GroupWithMeta | null>(null);

  // ── Fetch groups ─────────────────────────────────

  const fetchGroups = useCallback(async () => {
    if (!session?.user?.id) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('group_members')
        .select('group_id, role, parking_groups(*)')
        .eq('user_id', session.user.id);

      if (error) {
        console.error('Error fetching groups:', error.message);
        setLoading(false);
        return;
      }

      if (!data || data.length === 0) {
        setGroups([]);
        setGroupsWithMeta([]);
        setLoading(false);
        return;
      }

      const parsedGroups: DBParkingGroup[] = [];
      const metaList: GroupWithMeta[] = [];

      for (const row of data) {
        const pg = row.parking_groups as unknown as DBParkingGroup | null;
        if (!pg) continue;
        parsedGroups.push(pg);

        // Fetch member count per group
        const { count } = await supabase
          .from('group_members')
          .select('id', { count: 'exact', head: true })
          .eq('group_id', row.group_id);

        metaList.push({
          group: pg,
          role: row.role as DBGroupMember['role'],
          memberCount: count ?? 1,
        });
      }

      setGroups(parsedGroups);
      setGroupsWithMeta(metaList);
    } catch (e: any) {
      console.error('Error fetching groups:', e.message);
    } finally {
      setLoading(false);
    }
  }, [session?.user?.id, setGroups]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  // ── Handlers ─────────────────────────────────────

  const handleGroupPress = (meta: GroupWithMeta) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedGroupMeta(meta);
    setShowDetailModal(true);
  };

  const handleLeaveGroup = (groupId: string, groupName: string) => {
    Alert.alert(
      'Leave Group',
      `Are you sure you want to leave "${groupName}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            try {
              const { error } = await supabase
                .from('group_members')
                .delete()
                .eq('group_id', groupId)
                .eq('user_id', session!.user.id);

              if (error) {
                Alert.alert('Error', error.message);
                return;
              }

              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              setShowDetailModal(false);
              setSelectedGroupMeta(null);
              fetchGroups();
            } catch (e: any) {
              Alert.alert('Error', e.message);
            }
          },
        },
      ]
    );
  };

  const handleShareInviteCode = async (code: string, groupName: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await Share.share({
        message: `Join my parking group "${groupName}" on Park-It! Use code: ${code}`,
      });
    } catch (e: any) {
      // User cancelled share — no action needed
    }
  };

  // ── Role badge helper ────────────────────────────

  const roleBadgeColor = (role: DBGroupMember['role']) => {
    switch (role) {
      case 'owner':
        return colors.warning;
      case 'admin':
        return colors.success;
      default:
        return colors.textSecondary;
    }
  };

  // ── Render ───────────────────────────────────────

  return (
    <>
      <GlassCard delay={200} style={styles.sectionCard}>
        {/* Section header */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionLeft}>
            <Ionicons name="people" size={18} color={TabColors.profile} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Groups</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowJoinModal(true);
              }}
              style={[styles.actionButton, { backgroundColor: TabColors.profile + '15' }]}
            >
              <Ionicons name="enter-outline" size={14} color={TabColors.profile} />
              <Text style={[styles.actionButtonText, { color: TabColors.profile }]}>Join</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowCreateModal(true);
              }}
              style={[styles.actionButton, { backgroundColor: TabColors.park + '15' }]}
            >
              <Ionicons name="add" size={14} color={TabColors.park} />
              <Text style={[styles.actionButtonText, { color: TabColors.park }]}>Create</Text>
            </Pressable>
          </View>
        </View>

        {/* Loading state */}
        {loading && groupsWithMeta.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={colors.textSecondary} />
          </View>
        ) : groupsWithMeta.length === 0 ? (
          /* Empty state */
          <View style={[styles.emptyState, { borderColor: glass.border }]}>
            <Ionicons name="people-outline" size={28} color={colors.textTertiary} />
            <Text style={[styles.emptyStateText, { color: colors.textSecondary }]}>
              No groups yet
            </Text>
            <Text style={[styles.emptyStateSubtext, { color: colors.textTertiary }]}>
              Create a group or join one with an invite code
            </Text>
          </View>
        ) : (
          /* Groups list */
          groupsWithMeta.map((meta, idx) => (
            <Pressable
              key={meta.group.id}
              onPress={() => handleGroupPress(meta)}
              onLongPress={() => handleLeaveGroup(meta.group.id, meta.group.name)}
              style={[
                styles.groupRow,
                idx < groupsWithMeta.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: glass.border,
                },
              ]}
            >
              <View style={[styles.groupIcon, { backgroundColor: TabColors.profile + '12' }]}>
                <Ionicons name="people" size={20} color={TabColors.profile} />
              </View>
              <View style={styles.groupInfo}>
                <View style={styles.groupNameRow}>
                  <Text
                    style={[styles.groupName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {meta.group.name}
                  </Text>
                  <View
                    style={[
                      styles.roleBadge,
                      { backgroundColor: roleBadgeColor(meta.role) + '20' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.roleBadgeText,
                        { color: roleBadgeColor(meta.role) },
                      ]}
                    >
                      {meta.role}
                    </Text>
                  </View>
                </View>
                <View style={styles.groupMeta}>
                  <Ionicons name="person-outline" size={11} color={colors.textTertiary} />
                  <Text style={[styles.groupMetaText, { color: colors.textSecondary }]}>
                    {meta.memberCount} {meta.memberCount === 1 ? 'member' : 'members'}
                  </Text>
                  <Text style={[styles.groupMetaDot, { color: colors.textTertiary }]}> · </Text>
                  <Ionicons name="key-outline" size={11} color={colors.textTertiary} />
                  <Text style={[styles.groupMetaText, { color: colors.textSecondary }]}>
                    {meta.group.invite_code}
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
            </Pressable>
          ))
        )}
      </GlassCard>

      {/* Modals */}
      <CreateGroupModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={fetchGroups}
      />
      <JoinGroupModal
        visible={showJoinModal}
        onClose={() => setShowJoinModal(false)}
        onJoined={fetchGroups}
      />
      {selectedGroupMeta && (
        <GroupDetailModal
          visible={showDetailModal}
          onClose={() => {
            setShowDetailModal(false);
            setSelectedGroupMeta(null);
          }}
          groupMeta={selectedGroupMeta}
          onLeave={() =>
            handleLeaveGroup(selectedGroupMeta.group.id, selectedGroupMeta.group.name)
          }
          onShare={() =>
            handleShareInviteCode(
              selectedGroupMeta.group.invite_code,
              selectedGroupMeta.group.name
            )
          }
          onRefresh={fetchGroups}
        />
      )}
    </>
  );
}

// ── CreateGroupModal ─────────────────────────────────

function CreateGroupModal({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const glass = isDark ? Glass.dark : Glass.light;
  const session = useStore((s) => s.session);

  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('Error', 'Please enter a group name');
      return;
    }
    if (trimmed.length > 100) {
      Alert.alert('Error', 'Group name must be 100 characters or fewer');
      return;
    }
    if (!session?.user?.id) {
      Alert.alert('Error', 'You must be signed in to create a group');
      return;
    }

    setCreating(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const { data, error } = await supabase
        .from('parking_groups')
        .insert({ name: trimmed, created_by: session.user.id })
        .select()
        .single();

      if (error) {
        Alert.alert('Error', error.message);
        setCreating(false);
        return;
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setName('');
      onClose();
      onCreated();

      // Offer to share the new invite code
      if (data?.invite_code) {
        setTimeout(() => {
          Alert.alert(
            'Group Created',
            `Your invite code is: ${data.invite_code}`,
            [
              { text: 'OK', style: 'cancel' },
              {
                text: 'Share Code',
                onPress: () => {
                  Share.share({
                    message: `Join my parking group "${trimmed}" on Park-It! Use code: ${data.invite_code}`,
                  });
                },
              },
            ]
          );
        }, 400);
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
        <View style={styles.modalHeader}>
          <Pressable onPress={onClose} style={styles.modalClose}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.modalTitle, { color: colors.text }]}>Create Group</Text>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.modalContent}>
          <View>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Group Name *</Text>
            <View
              style={[
                styles.inputContainer,
                {
                  backgroundColor: glass.background,
                  borderColor: glass.border,
                },
              ]}
            >
              <Ionicons
                name="people-outline"
                size={18}
                color={colors.textTertiary}
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                value={name}
                onChangeText={setName}
                placeholder="Family, Office, Friends..."
                placeholderTextColor={colors.textTertiary}
                autoFocus
                maxLength={100}
                returnKeyType="done"
                onSubmitEditing={handleCreate}
              />
            </View>
          </View>

          <Text style={[styles.helperText, { color: colors.textTertiary }]}>
            An invite code will be generated automatically. Share it with others so they can join
            your group.
          </Text>

          <Pressable
            onPress={handleCreate}
            disabled={creating}
            style={[
              styles.primaryButton,
              {
                backgroundColor: TabColors.park,
                opacity: creating ? 0.7 : 1,
              },
            ]}
          >
            {creating ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.primaryButtonText}>Create Group</Text>
            )}
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

// ── JoinGroupModal ───────────────────────────────────

function JoinGroupModal({
  visible,
  onClose,
  onJoined,
}: {
  visible: boolean;
  onClose: () => void;
  onJoined: () => void;
}) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const glass = isDark ? Glass.dark : Glass.light;
  const session = useStore((s) => s.session);

  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);

  const handleJoin = async () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      Alert.alert('Error', 'Please enter an invite code');
      return;
    }
    if (!session?.user?.id) {
      Alert.alert('Error', 'You must be signed in to join a group');
      return;
    }

    setJoining(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      // Look up the group by invite code
      const { data: groupData, error: lookupError } = await supabase
        .from('parking_groups')
        .select('id, name')
        .eq('invite_code', trimmed)
        .single();

      if (lookupError || !groupData) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert('Not Found', 'No group found with that invite code. Please check and try again.');
        setJoining(false);
        return;
      }

      // Check if already a member
      const { data: existingMember } = await supabase
        .from('group_members')
        .select('id')
        .eq('group_id', groupData.id)
        .eq('user_id', session.user.id)
        .single();

      if (existingMember) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        Alert.alert('Already Joined', `You are already a member of "${groupData.name}".`);
        setJoining(false);
        return;
      }

      // Join the group
      const { error: joinError } = await supabase.from('group_members').insert({
        group_id: groupData.id,
        user_id: session.user.id,
        role: 'member',
      });

      if (joinError) {
        Alert.alert('Error', joinError.message);
        setJoining(false);
        return;
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Joined', `You have joined "${groupData.name}"!`);
      setCode('');
      onClose();
      onJoined();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setJoining(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
        <View style={styles.modalHeader}>
          <Pressable onPress={onClose} style={styles.modalClose}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.modalTitle, { color: colors.text }]}>Join Group</Text>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.modalContent}>
          <View>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Invite Code *</Text>
            <View
              style={[
                styles.inputContainer,
                {
                  backgroundColor: glass.background,
                  borderColor: glass.border,
                },
              ]}
            >
              <Ionicons
                name="key-outline"
                size={18}
                color={colors.textTertiary}
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                value={code}
                onChangeText={(t) => setCode(t.toUpperCase())}
                placeholder="Enter 8-character code"
                placeholderTextColor={colors.textTertiary}
                autoFocus
                autoCapitalize="characters"
                maxLength={8}
                returnKeyType="done"
                onSubmitEditing={handleJoin}
              />
            </View>
          </View>

          <Text style={[styles.helperText, { color: colors.textTertiary }]}>
            Ask the group owner for their invite code. Once you join, you can see where group
            members have parked.
          </Text>

          <Pressable
            onPress={handleJoin}
            disabled={joining}
            style={[
              styles.primaryButton,
              {
                backgroundColor: TabColors.park,
                opacity: joining ? 0.7 : 1,
              },
            ]}
          >
            {joining ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.primaryButtonText}>Join Group</Text>
            )}
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

// ── GroupDetailModal ─────────────────────────────────

function GroupDetailModal({
  visible,
  onClose,
  groupMeta,
  onLeave,
  onShare,
  onRefresh,
}: {
  visible: boolean;
  onClose: () => void;
  groupMeta: GroupWithMeta;
  onLeave: () => void;
  onShare: () => void;
  onRefresh: () => void;
}) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const glass = isDark ? Glass.dark : Glass.light;

  const [members, setMembers] = useState<DBGroupMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const { group, role } = groupMeta;

  // Animated leave button
  const leaveScale = useSharedValue(1);
  const leaveAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: leaveScale.value }],
  }));

  // Fetch members when modal opens
  useEffect(() => {
    if (!visible) return;

    const fetchMembers = async () => {
      setLoadingMembers(true);
      try {
        const { data, error } = await supabase
          .from('group_members')
          .select('*')
          .eq('group_id', group.id)
          .order('joined_at', { ascending: true });

        if (!error && data) {
          setMembers(data as DBGroupMember[]);
        }
      } catch (e: any) {
        console.error('Error fetching members:', e.message);
      } finally {
        setLoadingMembers(false);
      }
    };

    fetchMembers();
  }, [visible, group.id]);

  const memberRoleColor = (r: DBGroupMember['role']) => {
    switch (r) {
      case 'owner':
        return colors.warning;
      case 'admin':
        return colors.success;
      default:
        return colors.textTertiary;
    }
  };

  const memberRoleIcon = (r: DBGroupMember['role']): keyof typeof Ionicons.glyphMap => {
    switch (r) {
      case 'owner':
        return 'star';
      case 'admin':
        return 'shield-checkmark';
      default:
        return 'person';
    }
  };

  const createdDate = new Date(group.created_at).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
        <View style={styles.modalHeader}>
          <Pressable onPress={onClose} style={styles.modalClose}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
          <Text
            style={[styles.modalTitle, { color: colors.text }]}
            numberOfLines={1}
          >
            {group.name}
          </Text>
          <Pressable onPress={onShare} style={styles.modalClose} hitSlop={8}>
            <Ionicons name="share-outline" size={22} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.detailScrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Group info card */}
          <Animated.View entering={FadeInDown.delay(50).duration(350)}>
            <View
              style={[
                styles.detailInfoCard,
                {
                  backgroundColor: glass.background,
                  borderColor: glass.border,
                },
              ]}
            >
              <View style={styles.detailInfoRow}>
                <View style={styles.detailInfoItem}>
                  <Ionicons name="key-outline" size={16} color={colors.textSecondary} />
                  <Text style={[styles.detailInfoLabel, { color: colors.textSecondary }]}>
                    Invite Code
                  </Text>
                </View>
                <Pressable
                  onPress={onShare}
                  style={[styles.inviteCodePill, { backgroundColor: TabColors.park + '12' }]}
                >
                  <Text style={[styles.inviteCodeText, { color: TabColors.park }]}>
                    {group.invite_code}
                  </Text>
                  <Ionicons name="copy-outline" size={14} color={TabColors.park} />
                </Pressable>
              </View>

              <View style={[styles.detailDivider, { backgroundColor: glass.border }]} />

              <View style={styles.detailInfoRow}>
                <View style={styles.detailInfoItem}>
                  <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
                  <Text style={[styles.detailInfoLabel, { color: colors.textSecondary }]}>
                    Created
                  </Text>
                </View>
                <Text style={[styles.detailInfoValue, { color: colors.text }]}>
                  {createdDate}
                </Text>
              </View>

              <View style={[styles.detailDivider, { backgroundColor: glass.border }]} />

              <View style={styles.detailInfoRow}>
                <View style={styles.detailInfoItem}>
                  <Ionicons name="person-outline" size={16} color={colors.textSecondary} />
                  <Text style={[styles.detailInfoLabel, { color: colors.textSecondary }]}>
                    Your Role
                  </Text>
                </View>
                <View
                  style={[
                    styles.roleBadge,
                    { backgroundColor: memberRoleColor(role) + '20' },
                  ]}
                >
                  <Ionicons
                    name={memberRoleIcon(role)}
                    size={11}
                    color={memberRoleColor(role)}
                  />
                  <Text
                    style={[styles.roleBadgeText, { color: memberRoleColor(role) }]}
                  >
                    {role}
                  </Text>
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Members section */}
          <Animated.View entering={FadeInDown.delay(150).duration(350)}>
            <Text style={[styles.detailSectionTitle, { color: colors.text }]}>
              Members ({members.length})
            </Text>

            <View
              style={[
                styles.membersCard,
                {
                  backgroundColor: glass.background,
                  borderColor: glass.border,
                },
              ]}
            >
              {loadingMembers ? (
                <View style={styles.membersLoading}>
                  <ActivityIndicator size="small" color={colors.textSecondary} />
                </View>
              ) : members.length === 0 ? (
                <View style={styles.membersLoading}>
                  <Text style={[styles.emptyStateText, { color: colors.textSecondary }]}>
                    No members found
                  </Text>
                </View>
              ) : (
                members.map((member, idx) => (
                  <View
                    key={member.id}
                    style={[
                      styles.memberRow,
                      idx < members.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: glass.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.memberAvatar,
                        { backgroundColor: memberRoleColor(member.role) + '15' },
                      ]}
                    >
                      <Ionicons
                        name={memberRoleIcon(member.role)}
                        size={16}
                        color={memberRoleColor(member.role)}
                      />
                    </View>
                    <View style={styles.memberInfo}>
                      <Text
                        style={[styles.memberName, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {member.user_name || member.user_email || 'Member'}
                      </Text>
                      <Text style={[styles.memberJoined, { color: colors.textTertiary }]}>
                        Joined{' '}
                        {new Date(member.joined_at).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.memberRolePill,
                        { backgroundColor: memberRoleColor(member.role) + '15' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.memberRoleText,
                          { color: memberRoleColor(member.role) },
                        ]}
                      >
                        {member.role}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          </Animated.View>

          {/* Leave group button */}
          <Animated.View entering={FadeInDown.delay(250).duration(350)}>
            <Pressable
              onPressIn={() => {
                leaveScale.value = withSpring(0.97, Springs.button);
              }}
              onPressOut={() => {
                leaveScale.value = withSpring(1, Springs.button);
              }}
              onPress={onLeave}
            >
              <Animated.View
                style={[
                  styles.leaveButton,
                  {
                    backgroundColor: isDark
                      ? 'rgba(220, 38, 38, 0.12)'
                      : 'rgba(220, 38, 38, 0.06)',
                    borderColor: isDark
                      ? 'rgba(220, 38, 38, 0.25)'
                      : 'rgba(220, 38, 38, 0.15)',
                  },
                  leaveAnimStyle,
                ]}
              >
                <Ionicons name="exit-outline" size={20} color={colors.error} />
                <Text style={[styles.leaveButtonText, { color: colors.error }]}>
                  Leave Group
                </Text>
              </Animated.View>
            </Pressable>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// ── Styles ───────────────────────────────────────────

const styles = StyleSheet.create({
  // Section card
  sectionCard: {
    marginTop: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: Typography.headline.fontSize,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Loading
  loadingContainer: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    gap: 6,
  },
  emptyStateText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '500',
  },
  emptyStateSubtext: {
    fontSize: Typography.caption1.fontSize,
  },

  // Group rows
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  groupIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  groupInfo: {
    flex: 1,
  },
  groupNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  groupName: {
    fontSize: 15,
    fontWeight: '600',
    flexShrink: 1,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  groupMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  groupMetaText: {
    fontSize: 12,
  },
  groupMetaDot: {
    fontSize: 12,
  },

  // Modal shared styles
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  modalClose: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  modalContent: {
    paddingHorizontal: Spacing.xl,
    gap: Spacing.lg,
    paddingTop: Spacing.md,
  },
  label: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
    marginBottom: Spacing.xs,
    marginLeft: Spacing.xs,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
  },
  inputIcon: {
    marginRight: Spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: Typography.body.fontSize,
    height: '100%',
  },
  helperText: {
    fontSize: Typography.caption1.fontSize,
    lineHeight: 18,
    paddingHorizontal: Spacing.xs,
  },
  primaryButton: {
    height: 56,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },

  // Detail modal
  detailScrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  detailInfoCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  detailInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  detailInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailInfoLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  detailInfoValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  detailDivider: {
    height: StyleSheet.hairlineWidth,
  },
  inviteCodePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
  },
  inviteCodeText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
  },

  // Members
  detailSectionTitle: {
    fontSize: Typography.headline.fontSize,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  membersCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  membersLoading: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
  },
  memberAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '600',
  },
  memberJoined: {
    fontSize: 11,
    marginTop: 1,
  },
  memberRolePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  memberRoleText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'capitalize',
  },

  // Leave button
  leaveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginTop: Spacing.xl,
  },
  leaveButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
});

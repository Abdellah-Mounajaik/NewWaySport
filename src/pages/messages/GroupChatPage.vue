<template>
  <q-page class="grid-layout">
    
    <q-toolbar class="bg-white border-bottom shadow-1 grid-header">
      <q-btn flat round icon="arrow_back" to="/inbox" color="primary" />
      <q-avatar size="42px" class="q-mx-sm shadow-1">
        <img :src="groupInfo?.avatar_url || 'https://ui-avatars.com/api/?name=Group&background=4caf50&color=fff'">
      </q-avatar>
      <q-toolbar-title @click="showMembersDialog = true" class="cursor-pointer">
        <div class="text-subtitle1 text-weight-bold">{{ groupInfo?.name || 'Chargement...' }}</div>
        <div class="text-caption text-grey-6">{{ membersCount }} membres</div>
      </q-toolbar-title>
      
      <q-btn flat round icon="person_add" color="green-7" @click="showInviteDialog = true" />

      <q-btn flat round icon="more_vert" color="grey-7">
        <q-menu auto-close transition-show="scale" transition-hide="scale">
          <q-list style="min-width: 180px">
            
            <q-item clickable @click="createGroupSession">
              <q-item-section avatar>
                <q-icon name="sports_soccer" color="green-7" />
              </q-item-section>
              <q-item-section>Organiser un match</q-item-section>
            </q-item>
            
            <q-separator />
            <q-item clickable @click="confirmLeaveGroup">
              <q-item-section avatar><q-icon name="logout" color="orange-8" /></q-item-section>
              <q-item-section>Quitter le groupe</q-item-section>
            </q-item>
            <q-separator v-if="isCreator" />
            <q-item v-if="isCreator" clickable class="text-negative" @click="confirmDeleteGroup">
              <q-item-section avatar><q-icon name="delete_forever" color="negative" /></q-item-section>
              <q-item-section>Supprimer le groupe</q-item-section>
            </q-item>
          </q-list>
        </q-menu>
      </q-btn>
    </q-toolbar>

    <div class="grid-content bg-grey-1 relative-position">
      <q-scroll-area class="fit" ref="scrollAreaRef">
        <div class="q-pa-md">
          <div v-if="messages.length > 0">
            <div v-for="msg in messages" :key="msg.id" class="q-mb-md">
              <q-chat-message
                :name="msg.sender_name"
                :avatar="msg.sender_avatar"
                :text="[msg.content]"
                :sent="msg.sender_id === myId"
                :bg-color="msg.sender_id === myId ? 'light-green-7' : 'white'"
                :text-color="msg.sender_id === myId ? 'white' : 'black'"
                :stamp="formatTime(msg.created_at)"
              />
            </div>
            <div style="height: 60px; width: 100%;"></div>
          </div>
          <div v-else class="text-center q-pa-xl text-grey-6">
            <q-icon name="chat_bubble_outline" size="4em" />
            <div>Aucun message.</div>
          </div>
        </div>
      </q-scroll-area>
    </div>

    <q-toolbar class="bg-white q-pa-md border-top shadow-up-1 grid-footer">
      <q-input 
        rounded outlined dense 
        v-model="newMessage" 
        class="col" 
        placeholder="Écrire un message..." 
        @keyup.enter="void sendMessage()"
        bg-color="grey-2"
        @focus="scrollToBottom"
      />
      <q-btn round flat icon="send" color="green-7" @click="void sendMessage()" :disable="!newMessage.trim()" />
    </q-toolbar>

    <q-dialog v-model="showInviteDialog">
      <q-card style="min-width: 300px">
        <q-card-section class="text-h6">Inviter</q-card-section>
        <q-card-section>
          <q-select filled v-model="selectedUser" :options="friendsOptions" emit-value map-options label="Ami" />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Annuler" v-close-popup />
          <q-btn color="primary" label="Ajouter" @click="void inviteUser()" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="showMembersDialog">
      <q-card style="min-width: 300px">
        <q-card-section class="text-h6">Membres ({{ membersCount }})</q-card-section>
        <q-list separator>
          <q-item v-for="member in groupMembers" :key="member.id">
            <q-item-section avatar>
              <q-avatar>
                <img :src="member.profiles?.avatar_url || `https://ui-avatars.com/api/?name=${member.profiles?.first_name || 'U'}&background=random&length=1`">
              </q-avatar>
            </q-item-section>
            <q-item-section>{{ member.profiles?.first_name }} {{ member.profiles?.last_name }}</q-item-section>
          </q-item>
        </q-list>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'
import type { QScrollArea } from 'quasar'

interface Message { id: string; content: string; sender_id: string; created_at: string; sender_name: string; sender_avatar: string; }
interface SupabaseMessage { id: string; content: string; sender_id: string; created_at: string; profiles: { first_name: string; last_name: string; avatar_url: string | null; } | null; }
interface GroupInfo { id: string; name: string; avatar_url: string | null; created_by: string; }
interface GroupMember { id: string; role: string; profiles: { first_name: string; last_name: string; avatar_url: string | null; } | null; }
interface FriendOption { label: string; value: string; }

const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const groupId = route.params.id as string

const myId = ref('')
const groupInfo = ref<GroupInfo | null>(null)
const messages = ref<Message[]>([])
const groupMembers = ref<GroupMember[]>([])
const newMessage = ref('')
const membersCount = ref(0)
const scrollAreaRef = ref<QScrollArea | null>(null)
const showInviteDialog = ref(false)
const showMembersDialog = ref(false)
const selectedUser = ref<string | null>(null)
const friendsOptions = ref<FriendOption[]>([])

const isCreator = computed(() => groupInfo.value?.created_by === myId.value)
const formatTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const scrollToBottom = () => {
  void nextTick(() => {
    setTimeout(() => {
      if (scrollAreaRef.value) {
        scrollAreaRef.value.setScrollPercentage('vertical', 1.0, 0)
      }
    }, 100)
  })
}

const markAsRead = async () => {
  if (!myId.value) return
  await supabase.from('group_members')
    .update({ last_read_at: new Date().toISOString() })
    .eq('group_id', groupId)
    .eq('user_id', myId.value)
}

watch(messages, () => {
  scrollToBottom()
}, { deep: true })

const fetchMessages = async () => {
  const { data, error } = await supabase
    .from('direct_messages')
    .select('id, content, sender_id, created_at, profiles:sender_id(first_name, last_name, avatar_url)')
    .eq('group_id', groupId)
    .order('created_at', { ascending: true })

  if (!error && data) {
    const rawData = data as unknown as SupabaseMessage[]
    messages.value = rawData.map(m => {
      const firstName = m.profiles?.first_name || 'User'
      return {
        id: m.id, 
        content: m.content, 
        sender_id: m.sender_id, 
        created_at: m.created_at,
        sender_name: m.profiles ? `${m.profiles.first_name} ${m.profiles.last_name}` : 'Utilisateur',
        sender_avatar: m.profiles?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(firstName)}&background=random&color=fff&length=1`
      }
    })
    scrollToBottom()
    void markAsRead()
  }
}

const fetchGroupData = async () => {
  const { data: g } = await supabase.from('groups').select('*').eq('id', groupId).single()
  if (g) groupInfo.value = g as GroupInfo
  const { data: m } = await supabase.from('group_members').select('id, role, profiles(first_name, last_name, avatar_url)').eq('group_id', groupId)
  if (m) { groupMembers.value = m as unknown as GroupMember[]; membersCount.value = m.length; }
}

const fetchFriends = async () => {
  const { data: followData } = await supabase.from('followers').select('following_id').eq('follower_id', myId.value)
  if (followData && followData.length > 0) {
    const ids = followData.map(f => f.following_id)
    const { data: friends } = await supabase.from('profiles').select('id, first_name, last_name').in('id', ids)
    if (friends) friendsOptions.value = friends.map(f => ({ label: `${f.first_name} ${f.last_name}`, value: f.id }))
  }
}

const sendMessage = async () => {
  if (!newMessage.value.trim()) return
  const txt = newMessage.value
  newMessage.value = ''
  const { error } = await supabase.from('direct_messages').insert({ content: txt, sender_id: myId.value, group_id: groupId })
  if (error) $q.notify({ color: 'negative', message: error.message })
  else {
    void fetchMessages()
    void markAsRead()
  }
}

// --- FONCTION AJOUTÉE ICI POUR CRÉER UNE SESSION ---
const createGroupSession = () => {
  // Redirige vers CreateSessionPage avec l'ID du groupe
  // (Assure-toi que ta route s'appelle bien /create-session ou /create-match)
  void router.push(`/create-session?groupId=${groupId}`)
}

const confirmLeaveGroup = () => {
  $q.dialog({ title: 'Quitter', message: 'Quitter ?', cancel: true }).onOk(() => {
    void (async () => {
      await supabase.from('group_members').delete().eq('group_id', groupId).eq('user_id', myId.value)
      void router.push('/inbox')
    })()
  })
}

const confirmDeleteGroup = () => {
  $q.dialog({ title: 'Supprimer', message: 'Supprimer ?', cancel: true }).onOk(() => {
    void (async () => {
      await supabase.from('groups').delete().eq('id', groupId)
      void router.push('/inbox')
    })()
  })
}

const inviteUser = async () => {
  if (!selectedUser.value) return
  await supabase.from('group_members').insert({ group_id: groupId, user_id: selectedUser.value, role: 'member' })
  showInviteDialog.value = false; void fetchGroupData()
}

onMounted(async () => {
  const { data: userData } = await supabase.auth.getUser()
  if (userData.user) {
    myId.value = userData.user.id
    void fetchGroupData(); void fetchMessages(); void fetchFriends()
    supabase.channel(`group-${groupId}`).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `group_id=eq.${groupId}` }, () => {
      void fetchMessages()
    }).subscribe()
  }
})
</script>

<style scoped>
.grid-layout {
  display: grid;
  grid-template-rows: auto 1fr auto; 
  height: 100vh;
  height: 100dvh; 
  overflow: hidden; 
}
.grid-header { grid-row: 1; }
.grid-content { grid-row: 2; overflow: hidden; }
.grid-footer { grid-row: 3; z-index: 10; }
.border-bottom { border-bottom: 1px solid #e0e0e0; }
.border-top { border-top: 1px solid #e0e0e0; }
.cursor-pointer { cursor: pointer; }
</style>
<template>
  <q-page class="bg-grey-2">
    <div class="q-pa-md bg-white shadow-1 row items-center q-mb-sm">
      <div class="text-h6 text-weight-bold">Messages</div>
      <q-space />
      <q-btn round flat icon="group_add" color="light-green-7" class="q-mr-sm" @click="showGroupDialog = true">
        <q-tooltip>Créer un groupe</q-tooltip>
      </q-btn>
      <q-btn round flat icon="person_add" color="green-7" to="/search-friends" />
    </div>

    <q-dialog v-model="showGroupDialog" transition-show="slide-up" transition-hide="slide-down">
      <q-card class="group-creation-card" style="width: 100%; max-width: 450px; border-radius: 20px 20px 0 0;">
        <q-card-section class="row items-center q-pb-none">
          <div class="text-h6 text-weight-bolder">Nouveau Groupe</div>
          <q-space />
          <q-btn icon="close" flat round dense v-close-popup />
        </q-card-section>

        <q-card-section class="text-center q-pa-lg">
          <div class="avatar-upload-container q-mb-xl" @click="triggerFileUpload">
            <q-avatar size="120px" class="shadow-2 group-avatar-placeholder" square>
              <img v-if="imageUrl" :src="imageUrl" alt="Group Avatar">
              <q-icon v-else name="group" size="60px" color="grey-6" />
            </q-avatar>
            <input type="file" ref="fileInput" style="display: none" accept="image/*" @change="onFileSelected">
            <q-btn flat color="primary" label="Modifier la photo" class="q-mt-sm" />
          </div>

          <q-input v-model="newGroupName" label="Nom du groupe" outlined rounded class="q-mb-md" maxlength="30" counter />
          <q-input v-model="groupDescription" type="textarea" label="Description" outlined rounded maxlength="500" counter />
        </q-card-section>

        <q-card-actions class="q-pa-lg">
          <q-btn unelevated rounded color="light-green-7" label="Créer le groupe" class="full-width" :loading="creating" @click="void handleCreateGroup()" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <div v-if="loading" class="text-center q-pa-xl">
      <q-spinner color="green-7" size="2em" />
    </div>

    <q-list v-else-if="conversations.length > 0" class="bg-white separator">
      <q-item 
        v-for="conv in conversations" 
        :key="conv.userId" 
        clickable 
        v-ripple 
        :to="conv.isGroup ? `/group-chat/${conv.userId}` : `/chat/${conv.userId}`" 
        class="q-py-md"
      >
        <q-item-section avatar>
          <q-avatar size="50px">
            <img :src="conv.avatar" alt="Avatar">
          </q-avatar>
        </q-item-section>

        <q-item-section>
          <div class="row justify-between items-center no-wrap">
            <div class="text-weight-bold ellipsis col">
              {{ conv.name }}
              <q-badge v-if="conv.isGroup" color="green-2" text-color="green-9" class="q-ml-xs">Groupe</q-badge>
            </div>
            
            <div class="column items-end q-ml-sm">
              <span class="text-caption text-grey-6" style="font-size: 0.8em;">{{ conv.time }}</span>
              <q-badge v-if="conv.unreadCount > 0" color="red" rounded class="q-mt-xs">
                {{ conv.unreadCount }}
              </q-badge>
            </div>
          </div>

          <q-item-label caption lines="1" class="q-mt-xs" :class="conv.unreadCount > 0 ? 'text-weight-bold text-black' : ''">
            {{ conv.lastMessage }}
          </q-item-label>
        </q-item-section>
      </q-item>
    </q-list>

    <div v-else class="text-center q-pa-xl text-grey-7">
      <q-icon name="chat_bubble_outline" size="4em" />
      <div>Aucune conversation.</div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'
import type { RealtimeChannel } from '@supabase/supabase-js'

const $q = useQuasar()

interface Conversation {
  userId: string;
  name: string;
  avatar: string;
  lastMessage: string;
  time: string;
  isGroup: boolean;
  rawDate: string;
  unreadCount: number;
}

interface ProfileData { first_name: string; last_name: string; }
interface LastMessageGroup { content: string; created_at: string; profiles: ProfileData | null; }
interface GroupMembershipResponse { group_id: string; last_read_at: string | null; groups: { id: string; name: string; avatar_url: string | null; } | null; }
interface PrivateMessageResponse {
  sender_id: string; receiver_id: string; content: string; created_at: string; is_read: boolean;
  profiles: { id: string; first_name: string; last_name: string; avatar_url: string | null; } | null;
}

const loading = ref(true)
const creating = ref(false)
const showGroupDialog = ref(false)
const newGroupName = ref('')
const groupDescription = ref('')
const conversations = ref<Conversation[]>([])
const fileInput = ref<HTMLInputElement | null>(null)
const imageUrl = ref('')
const selectedFile = ref<File | null>(null)
let channel: RealtimeChannel | null = null

const triggerFileUpload = () => fileInput.value?.click()

const onFileSelected = (event: Event) => {
  const target = event.target as HTMLInputElement
  if (target.files?.[0]) {
    selectedFile.value = target.files[0]
    imageUrl.value = URL.createObjectURL(selectedFile.value)
  }
}

const fetchConversations = async () => {
  if (conversations.value.length === 0) loading.value = true
  const { data: authData } = await supabase.auth.getUser()
  const user = authData.user
  if (!user) return

  try {
    // 1. GROUPES
    const { data: membershipData, error: memError } = await supabase
      .from('group_members')
      .select('group_id, last_read_at, groups(id, name, avatar_url)')
      .eq('user_id', user.id)

    if (memError) console.error("Erreur Membres:", memError)

    const groupConvs: Conversation[] = []

    if (membershipData) {
      const typedMembership = membershipData as unknown as GroupMembershipResponse[]

      for (const item of typedMembership) {
        const g = item.groups
        if (!g) continue
        
        const lastRead = item.last_read_at || '2000-01-01T00:00:00Z'
        const { count } = await supabase
          .from('direct_messages')
          .select('*', { count: 'exact', head: true })
          .eq('group_id', g.id)
          .gt('created_at', lastRead)
          .neq('sender_id', user.id)
        
        const { data: lastMsgData } = await supabase
          .from('direct_messages')
          .select('content, created_at, profiles:sender_id(first_name, last_name)')
          .eq('group_id', g.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()

        const typedMsg = lastMsgData as unknown as LastMessageGroup | null
        let displayMsg = "Aucun message"
        let dateMsg = "0"
        
        if (typedMsg) {
          const sender = typedMsg.profiles ? `${typedMsg.profiles.first_name} ${typedMsg.profiles.last_name}` : 'Utilisateur'
          displayMsg = `${sender}: ${typedMsg.content}`
          dateMsg = typedMsg.created_at
        }

        groupConvs.push({
          userId: g.id,
          name: g.name,
          avatar: g.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(g.name)}&background=4caf50&color=fff`,
          lastMessage: displayMsg,
          time: typedMsg ? new Date(typedMsg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "",
          isGroup: true,
          rawDate: dateMsg,
          unreadCount: count || 0
        })
      }
    }

    // 2. MESSAGES PRIVÉS
    const { data: privateMsgs } = await supabase
      .from('direct_messages')
      .select('sender_id, receiver_id, content, created_at, is_read, profiles:receiver_id(id, first_name, last_name, avatar_url)')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .is('group_id', null)
      .order('created_at', { ascending: false })

    const privateConvs: Conversation[] = []
    const processedIds = new Set<string>()

    if (privateMsgs) {
      const typedMsgs = privateMsgs as unknown as PrivateMessageResponse[]
      const unreadCountsPriv = new Map<string, number>()
      
      typedMsgs.forEach(m => {
        if (m.receiver_id === user.id && !m.is_read) {
          const sender = m.sender_id
          unreadCountsPriv.set(sender, (unreadCountsPriv.get(sender) || 0) + 1)
        }
      })

      typedMsgs.forEach((msg) => {
        const otherId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id
        if (otherId && !processedIds.has(otherId)) {
          processedIds.add(otherId)
          const profile = msg.profiles
          
          // ICI : Prénom pour l'avatar
          const firstName = profile ? profile.first_name : 'User'

          privateConvs.push({
            userId: otherId,
            name: profile ? `${profile.first_name} ${profile.last_name}` : "Utilisateur",
            
            // Avatar avec 1ère lettre du prénom
            avatar: profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(firstName)}&background=random&color=fff&length=1`,
            
            lastMessage: msg.content,
            time: new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isGroup: false,
            rawDate: msg.created_at,
            unreadCount: unreadCountsPriv.get(otherId) || 0
          })
        }
      })
    }

    const allConvs = [...groupConvs, ...privateConvs]
    conversations.value = allConvs.sort((a, b) => new Date(b.rawDate).getTime() - new Date(a.rawDate).getTime())

  } catch (err) {
    console.error('Erreur Inbox:', err)
  } finally {
    loading.value = false
  }
}

const handleCreateGroup = async () => {
  if (!newGroupName.value.trim()) return
  creating.value = true
  try {
    const { data: userData } = await supabase.auth.getUser()
    const user = userData.user
    if (!user) return

    let finalAvatarUrl = ''
    if (selectedFile.value) {
      const fileName = `${Date.now()}-${selectedFile.value.name}`
      await supabase.storage.from('group-avatars').upload(fileName, selectedFile.value)
      const { data: urlData } = supabase.storage.from('group-avatars').getPublicUrl(fileName)
      finalAvatarUrl = urlData.publicUrl
    }

    const { data: group, error: gErr } = await supabase
      .from('groups')
      .insert({ name: newGroupName.value, description: groupDescription.value, avatar_url: finalAvatarUrl, created_by: user.id })
      .select().single()

    if (gErr) throw gErr
    await supabase.from('group_members').insert({ group_id: group.id, user_id: user.id, role: 'admin', last_read_at: new Date().toISOString() })
    $q.notify({ color: 'positive', message: 'Groupe créé !', icon: 'check' })
    showGroupDialog.value = false
    newGroupName.value = ''; groupDescription.value = ''; imageUrl.value = ''; selectedFile.value = null
    await fetchConversations()
  } catch (err) {
    console.error(err)
    $q.notify({ color: 'negative', message: 'Erreur', icon: 'error' })
  } finally {
    creating.value = false
  }
}

onMounted(() => {
  void fetchConversations()
  channel = supabase.channel('inbox_realtime')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages' }, () => {
      void fetchConversations()
    })
    .subscribe()
})

onUnmounted(() => {
  if (channel) void supabase.removeChannel(channel)
})
</script>

<style scoped>
.group-avatar-placeholder { background: #f5f5f5; border: 2px dashed #ccc; }
.avatar-upload-container { cursor: pointer; }
.ellipsis { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
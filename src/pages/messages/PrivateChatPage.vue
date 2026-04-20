<template>
  <q-page class="grid-layout">
    
    <div class="bg-white shadow-1 grid-header row items-center q-px-md q-py-sm">
      <q-btn icon="arrow_back" flat round dense @click="$router.back()" color="primary" />
      <q-avatar size="40px" class="q-ml-sm">
        <img :src="otherUserAvatar">
      </q-avatar>
      <div class="q-ml-md">
        <div class="text-subtitle1 text-weight-bold">{{ otherUserName }}</div>
        <div class="text-caption text-grey">En ligne</div>
      </div>
    </div>

    <div class="grid-content bg-grey-2 relative-position">
      <q-scroll-area class="fit" ref="scrollAreaRef">
        <div class="q-pa-md">
          <div v-if="messages.length > 0">
            <div v-for="msg in messages" :key="msg.id" class="row q-mb-sm"
              :class="msg.sender_id === myUserId ? 'justify-end' : 'justify-start'">
              
              <div class="chat-bubble q-pa-sm rounded-borders shadow-1"
                :class="msg.sender_id === myUserId ? 'bg-green-7 text-white' : 'bg-white text-black'">
                <div>{{ msg.content }}</div>
                <div class="text-right text-caption" 
                     :class="msg.sender_id === myUserId ? 'text-green-2' : 'text-grey-6'" 
                     style="font-size: 0.7em;">
                  {{ formatTime(msg.created_at) }}
                </div>
              </div>
            </div>
            <div style="height: 20px;"></div>
          </div>
        </div>
      </q-scroll-area>
    </div>

    <div class="bg-white q-pa-sm row items-center border-top shadow-up-1 grid-footer">
      <q-input 
        v-model="newMessage" 
        rounded 
        outlined 
        dense 
        placeholder="Message..." 
        class="col-grow" 
        @keyup.enter="sendMessage" 
        bg-color="grey-1" 
        @focus="scrollToBottom"
      />
      <q-btn 
        round 
        flat 
        icon="send" 
        color="green-7" 
        :disable="!newMessage.trim()" 
        @click="sendMessage" 
      />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { supabase } from 'src/boot/supabase'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { QScrollArea } from 'quasar'

interface Message {
  id: string;
  content: string;
  sender_id: string;
  receiver_id: string;
  created_at: string;
}

interface UserProfile {
  first_name?: string;
  last_name?: string;
  avatar_url?: string;
}

const route = useRoute()
const targetUserId = route.params.userId as string 
const myUserId = ref('')
const newMessage = ref('')
const messages = ref<Message[]>([])
// Changement ici : on utilise le type QScrollArea
const scrollAreaRef = ref<QScrollArea | null>(null)
const otherUserProfile = ref<UserProfile>({})
let channel: RealtimeChannel | null = null

const otherUserName = computed(() => 
  otherUserProfile.value.first_name ? `${otherUserProfile.value.first_name} ${otherUserProfile.value.last_name}` : 'Utilisateur'
)

const otherUserAvatar = computed(() => 
  otherUserProfile.value.avatar_url || `https://ui-avatars.com/api/?name=${otherUserName.value}&background=e0e0e0&color=333`
)

const formatTime = (isoString: string) => {
  return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// NOUVELLE FONCTION DE SCROLL (Version Grid/Quasar)
const scrollToBottom = () => {
  void nextTick(() => {
    setTimeout(() => {
      if (scrollAreaRef.value) {
        scrollAreaRef.value.setScrollPercentage('vertical', 1.0, 0)
      }
    }, 100)
  })
}

// Surveillance automatique des messages
watch(messages, () => {
  scrollToBottom()
}, { deep: true })

const markAsRead = async () => {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return

  const { error } = await supabase
    .from('direct_messages')
    .update({ is_read: true })
    .eq('receiver_id', user.id)
    .eq('is_read', false)
    .select()

  if (error) console.error('Erreur SQL:', error.message)
}

const fetchMessages = async () => {
  const { data } = await supabase
    .from('direct_messages')
    .select('*')
    .or(`and(sender_id.eq.${myUserId.value},receiver_id.eq.${targetUserId}),and(sender_id.eq.${targetUserId},receiver_id.eq.${myUserId.value})`)
    .order('created_at', { ascending: true })

  if (data) {
    messages.value = data as Message[]
    scrollToBottom()
  }
}

const sendMessage = async () => {
  if (!newMessage.value.trim()) return
  const text = newMessage.value
  newMessage.value = '' 

  const { data, error } = await supabase
    .from('direct_messages')
    .insert({
      sender_id: myUserId.value,
      receiver_id: targetUserId,
      content: text
    })
    .select().single()

  if (error) console.error('Erreur envoi:', error)
  else if (data) {
    messages.value.push(data as Message)
    // Le watch s'occupera du scroll
  }
}

onMounted(async () => {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  myUserId.value = user.id

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', targetUserId).single()
  if (profile) otherUserProfile.value = profile as UserProfile

  await fetchMessages()
  await markAsRead()

  channel = supabase.channel(`chat_${targetUserId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'direct_messages' },
      (payload) => {
        const newMsg = payload.new as Message
        
        if (
          (newMsg.sender_id === myUserId.value && newMsg.receiver_id === targetUserId) ||
          (newMsg.sender_id === targetUserId && newMsg.receiver_id === myUserId.value)
        ) {
          const alreadyExists = messages.value.some(m => m.id === newMsg.id)
          if (!alreadyExists) {
            messages.value.push(newMsg)
            
            if (newMsg.sender_id === targetUserId) {
              markAsRead().catch(e => console.error(e))
            }
          }
        }
      }
    )
    .subscribe()
})

onUnmounted(() => {
  if (channel) void supabase.removeChannel(channel)
})
</script>

<style scoped>
/* CSS GRID : La clé pour que tout tienne en place */
.grid-layout {
  display: grid;
  grid-template-rows: auto 1fr auto;
  height: 100vh;
  height: 100dvh; /* Mobile fix */
  overflow: hidden;
}

.grid-header {
  grid-row: 1;
  z-index: 10;
}

.grid-content {
  grid-row: 2;
  overflow: hidden; /* Important pour QScrollArea */
}

.grid-footer {
  grid-row: 3;
  z-index: 10;
}

.chat-bubble { max-width: 75%; border-radius: 12px; font-size: 0.95rem; }
.border-top { border-top: 1px solid #e0e0e0; }
</style>
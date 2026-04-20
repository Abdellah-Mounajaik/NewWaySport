<template>
  <q-dialog 
    v-model="isOpen" 
    :maximized="isMobile" 
    transition-show="slide-up"
    transition-hide="slide-down"
  >
    <q-card 
      class="column bg-grey-2 no-shadow"
      :class="{ 'full-height': isMobile, 'full-width': isMobile }"
      :style="!isMobile ? 'width: 500px; height: 80vh; border-radius: 12px;' : ''"
    >
      
      <q-card-section class="row items-center justify-between bg-white q-py-sm shadow-1 sticky-header">
        <div class="row items-center no-wrap">
          <q-avatar color="green-1" text-color="green-8" icon="chat" size="md" class="q-mr-sm"/>
          <div class="ellipsis">
            <div class="text-subtitle2 text-weight-bold line-height-tight ellipsis">Discussion</div>
            <div class="text-caption text-grey-7">Match en direct</div>
          </div>
        </div>
        <q-btn icon="close" flat round dense v-close-popup color="grey-8" />
      </q-card-section>

      <q-card-section class="col scroll q-pa-sm q-pb-md" ref="scrollAreaRef">
        
        <div v-if="loading && messages.length === 0" class="text-center q-mt-md">
          <q-spinner-dots color="green-7" size="2em" />
        </div>

        <div v-else-if="messages.length === 0" class="column flex-center full-height text-grey-6">
          <q-icon name="forum" size="50px" class="q-mb-sm opacity-50" />
          <p>Aucun message</p>
        </div>

        <div v-else class="column justify-end" style="min-height: 100%;">
          <div class="q-gutter-y-sm">
            
            <div v-for="msg in messages" :key="msg.id" 
                 :class="['row no-wrap items-end', isMe(msg.user_id) ? 'justify-end' : 'justify-start']">
              
              <div v-if="!isMe(msg.user_id)" class="q-mr-xs">
                <q-avatar size="26px" class="shadow-1">
                  <img :src="msg.profiles?.avatar_url || `https://ui-avatars.com/api/?name=${msg.profiles?.first_name}+${msg.profiles?.last_name}&background=e0e0e0&color=333`" />
                </q-avatar>
              </div>

              <div 
                class="message-bubble q-pa-sm shadow-1"
                :class="isMe(msg.user_id) ? 'my-message bg-green-7 text-white' : 'other-message bg-white text-black'"
              >
                <div v-if="!isMe(msg.user_id)" class="text-weight-bold text-grey-8 q-mb-xs" style="font-size: 0.65rem;">
                  {{ msg.profiles?.first_name }}
                </div>
                
                <div class="text-body2" style="word-break: break-word; line-height: 1.2;">
                  {{ msg.content }}
                </div>

                <div class="row justify-end items-center q-mt-xs" style="opacity: 0.7; font-size: 0.6rem;">
                  <span>{{ formatTime(msg.created_at) }}</span>
                  <q-icon v-if="isMe(msg.user_id)" name="done_all" size="10px" class="q-ml-xs" />
                </div>
              </div>

            </div>
          </div>
        </div>
      </q-card-section>

      <q-card-actions class="bg-white q-px-md q-py-sm border-top">
        <q-form @submit.prevent="sendMessage" class="row items-center no-wrap full-width">
          <q-input 
            v-model="newMessage" 
            placeholder="Écrire un message..." 
            dense 
            outlined 
            rounded 
            class="col-grow q-mr-sm" 
            bg-color="grey-1"
            autogrow
            :disable="sending"
            @keydown.enter.prevent="sendMessage"
          />
          <q-btn 
            type="submit" 
            round 
            color="green-7" 
            icon="send" 
            unelevated 
            size="sm"
            :disable="!newMessage.trim() || sending" 
            :loading="sending"
          />
        </q-form>
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch, nextTick, onUnmounted, computed, type ComponentPublicInstance } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'
import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js'

const $q = useQuasar()
const isMobile = computed(() => $q.screen.lt.sm) // Mobile si plus petit que 600px

interface Profile { 
  first_name: string; 
  last_name: string;
  avatar_url?: string;
}

interface Message {
  id: string;
  user_id: string;
  match_id: string;
  content: string;
  created_at: string;
  profiles?: Profile | null;
}

const props = defineProps<{ matchId: string }>()
const isOpen = defineModel('modelValue', { default: false })

const messages = ref<Message[]>([])
const newMessage = ref('')
const loading = ref(true)
const sending = ref(false)
const scrollAreaRef = ref<ComponentPublicInstance | null>(null)
const lastLoadedMatchId = ref('')
let subscription: RealtimeChannel | null = null
const myUserId = ref('')

void supabase.auth.getUser().then(({ data }) => {
  myUserId.value = data.user?.id || ''
})

const isMe = (id: string) => id === myUserId.value
const formatTime = (d: string) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const fetchMessages = async () => {
  if (messages.value.length === 0) loading.value = true
  const { data } = await supabase
    .from('match_messages')
    .select(`*, profiles(first_name, last_name, avatar_url)`)
    .eq('match_id', props.matchId)
    .order('created_at', { ascending: true })
  
  if (data) {
    messages.value = data as unknown as Message[]
    scrollToBottom()
  }
  loading.value = false
}

const subscribeToChat = () => {
  if (subscription) void supabase.removeChannel(subscription)
  subscription = supabase
    .channel(`chat:${props.matchId}`)
    .on('postgres_changes', { 
      event: 'INSERT', 
      schema: 'public', 
      table: 'match_messages', 
      filter: `match_id=eq.${props.matchId}` 
    }, (payload: RealtimePostgresChangesPayload<Message>) => {
      const handleNewMessage = async () => {
        const newRecord = payload.new as Message
        const { data: profile } = await supabase
          .from('profiles')
          .select('first_name, last_name, avatar_url')
          .eq('id', newRecord.user_id)
          .single()
        
        messages.value.push({ ...newRecord, profiles: profile })
        scrollToBottom()
      }
      void handleNewMessage()
    })
    .subscribe()
}

const sendMessage = async () => {
  if (!newMessage.value.trim() || !myUserId.value) return
  sending.value = true
  const text = newMessage.value
  newMessage.value = '' 

  const { error } = await supabase.from('match_messages').insert({
    match_id: props.matchId,
    user_id: myUserId.value,
    content: text
  })

  if (error) newMessage.value = text 
  else scrollToBottom()
  sending.value = false
}

const scrollToBottom = () => {
  void nextTick(() => {
    if (scrollAreaRef.value) {
      const el = scrollAreaRef.value.$el as HTMLElement
      el.scrollTop = el.scrollHeight
    }
  })
}

watch(isOpen, (val) => {
  if (val) {
    if (props.matchId !== lastLoadedMatchId.value) {
      messages.value = []
      loading.value = true
    }
    lastLoadedMatchId.value = props.matchId
    void fetchMessages()
    subscribeToChat()
    setTimeout(() => scrollToBottom(), 150)
  } else if (subscription) {
    void supabase.removeChannel(subscription)
  }
})

onUnmounted(() => {
  if (subscription) void supabase.removeChannel(subscription)
})
</script>

<style scoped>
.sticky-header {
  position: sticky;
  top: 0;
  z-index: 100;
}

.message-bubble {
  max-width: 85%; /* Plus de place sur mobile */
  border-radius: 14px;
  position: relative;
  min-width: 50px;
}

.my-message { border-bottom-right-radius: 2px; }
.other-message { border-bottom-left-radius: 2px; }

.border-top { border-top: 1px solid #e0e0e0; }

.line-height-tight { line-height: 1.1; }

/* Correction pour iPhone : éviter que le clavier ne cache le bouton */
@supports (-webkit-touch-callout: none) {
  .q-card-actions {
    padding-bottom: env(safe-area-inset-bottom);
  }
}
</style>
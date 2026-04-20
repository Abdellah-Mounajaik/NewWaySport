<template>
  <q-page class="bg-grey-2 q-pa-md">
    
    <div class="text-h6 q-mb-md text-center text-weight-bold">Mes Matchs</div>

    <div class="row justify-center q-mb-md">
      <q-tabs 
        v-model="currentTab" 
        dense 
        class="text-grey bg-white rounded-borders shadow-1" 
        active-color="green-8" 
        indicator-color="green-8"
        align="justify"
        narrow-indicator
        style="width: 100%; max-width: 400px;"
      >
        <q-tab name="upcoming" label="À venir" />
        <q-tab name="invites" label="Invitations">
          <q-badge v-if="invitesCount > 0" color="red" floating>{{ invitesCount }}</q-badge>
        </q-tab>
        <q-tab name="history" label="Historique" />
      </q-tabs>
    </div>

    <div v-if="filteredMatches.length === 0" class="column flex-center q-pa-xl text-grey-7">
      <q-icon name="event_busy" size="50px" class="q-mb-sm" />
      <p v-if="currentTab === 'upcoming'">Aucun match confirmé.</p>
      <p v-else-if="currentTab === 'invites'">Aucune invitation.</p>
      <p v-else>Aucun historique.</p>
      
      <q-btn v-if="currentTab !== 'history'" to="/create-session" color="green-7" label="Organiser un match" unelevated rounded class="q-mt-sm" />
    </div>

    <div v-else class="q-gutter-y-md">
      <q-card 
        v-for="(item, index) in filteredMatches" 
        :key="item.match?.id || index" 
        class="my-card shadow-1 border-left-green"
      >
        <q-card-section>
          
          <div class="row justify-between items-start">
            <div>
              <div class="text-subtitle1 text-weight-bold text-green-9">
                {{ formatDate(item.match?.start_time || '') }}
              </div>
              <div class="text-caption text-grey-8 q-mb-xs">
                {{ formatTime(item.match?.start_time || '') }}
              </div>

              <div class="q-mt-xs">
                <q-badge v-if="item.match?.is_private" color="purple-1" text-color="purple-9" icon="lock" label="Privé" class="q-mr-sm" />
                <q-badge v-else color="blue-1" text-color="blue-9" icon="public" label="Public" />
                <q-badge v-if="currentTab === 'invites'" color="orange" label="Invitation" class="q-ml-sm" />
              </div>
            </div>

            <q-btn 
              v-if="item.match"
              round flat dense 
              icon="chat_bubble" 
              color="green-7" 
              @click="openChat(item.match.id)"
            >
              <q-tooltip>Discussion</q-tooltip>
            </q-btn>
          </div>

          <q-separator class="q-my-sm" />

          <div class="row justify-between items-center">
            <div class="column">
              <div class="text-weight-bold">{{ item.match?.courts?.centres?.name || 'Stade inconnu' }}</div>
              <div class="row items-center text-caption text-grey-8">
                <q-icon name="stadium" class="q-mr-xs text-green-7" />
                {{ item.match?.courts?.name || 'Terrain' }}
              </div>
            </div>
          </div>

          <div class="q-mt-md" v-if="item.match">
            
            <template v-if="currentTab === 'invites'">
              <div class="text-center text-caption text-grey-7 q-mb-sm">Choisir son équipe :</div>
              <div class="row q-gutter-x-sm justify-center">
                <q-btn unelevated color="green-7" label="Rejoindre A" size="sm" @click="respondToInvite(item.match.id, 'confirmed', 'A')" />
                <q-btn unelevated color="blue-7" label="Rejoindre B" size="sm" @click="respondToInvite(item.match.id, 'confirmed', 'B')" />
                <q-btn flat color="negative" label="Refuser" size="sm" @click="respondToInvite(item.match.id, 'declined')" />
              </div>
            </template>

            <template v-else-if="currentTab === 'upcoming'">
              <div class="row justify-end q-gutter-x-sm">
                <q-btn 
                  v-if="item.match.creator_id === myUserId"
                  icon="delete" label="Annuler" 
                  color="red-1" text-color="red" 
                  flat dense rounded size="sm"
                  @click="cancelMatch(item.match.id)"
                />
                <q-btn 
                  v-else
                  icon="logout" label="Se désister" 
                  color="orange-1" text-color="orange-9" 
                  flat dense rounded size="sm"
                  @click="leaveMatch(item.match.id)"
                />
              </div>
            </template>

             <template v-else>
               <div class="text-right"><q-badge outline color="grey" label="Terminé" /></div>
            </template>

          </div>

        </q-card-section>
      </q-card>
    </div>

    <MatchChatDialog v-model="isChatOpen" :match-id="activeChatMatchId" />

  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'
import MatchChatDialog from 'components/MatchChatDialog.vue' 

interface MatchData {
  status: string;
  match: {
    id: string;
    start_time: string;
    creator_id: string;
    is_private: boolean;
    courts: { name: string; centres: { name: string } } | null;
  } | null;
}

const $q = useQuasar()
const currentTab = ref('upcoming')
const myUserId = ref('')
const all = ref<MatchData[]>([])

// Chat
const isChatOpen = ref(false)
const activeChatMatchId = ref('')

// --- COMPUTED ---
const filteredMatches = computed(() => {
  const now = new Date()
  if (currentTab.value === 'invites') {
    return all.value.filter(p => p.status === 'invited' && p.match && new Date(p.match.start_time) > now)
  } else if (currentTab.value === 'upcoming') {
    return all.value.filter(p => p.status === 'confirmed' && p.match && new Date(p.match.start_time) > now)
  } else {
    return all.value.filter(p => p.match && new Date(p.match.start_time) < now)
  }
})

const invitesCount = computed(() => {
  const now = new Date()
  return all.value.filter(p => p.status === 'invited' && p.match && new Date(p.match.start_time) > now).length
})

// --- FONCTIONS ---

const fetchMyMatches = async () => {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  myUserId.value = user.id

  const { data, error } = await supabase
    .from('match_participants')
    .select(`
      status,
      match:matches (
        id, start_time, creator_id, is_private,
        courts ( name, centres ( name ) )
      )
    `)
    .eq('player_id', user.id)
    .order('created_at', { ascending: false })

  if (error) console.error(error)
  if (data) {
    all.value = data.filter(d => d.match !== null) as unknown as MatchData[]
  }
}

// MISE A JOUR : On accepte une équipe (A ou B)
const respondToInvite = async (matchId: string, response: string, team?: string) => {
  if (response === 'declined') {
     await supabase.from('match_participants').delete().eq('match_id', matchId).eq('player_id', myUserId.value)
     $q.notify({ color: 'grey', message: 'Invitation refusée' })
  } else {
     // On met à jour le statut ET l'équipe choisie
     await supabase
        .from('match_participants')
        .update({ status: 'confirmed', team: team || 'A' })
        .eq('match_id', matchId)
        .eq('player_id', myUserId.value)
     
     $q.notify({ color: 'positive', message: `Match rejoint (Équipe ${team}) !` })
  }
  await fetchMyMatches()
}

const leaveMatch = (matchId: string) => {
  $q.dialog({ title: 'Se désister ?', message: 'Votre place sera libérée.', cancel: true }).onOk(() => {
    void (async () => {
      await supabase.from('match_participants').delete().eq('match_id', matchId).eq('player_id', myUserId.value)
      $q.notify({ color: 'info', message: 'Vous avez quitté le match' })
      await fetchMyMatches()
    })()
  })
}

const cancelMatch = (matchId: string) => {
  $q.dialog({ title: 'Annuler ?', message: 'Cela supprimera le match.', cancel: true, color: 'negative' }).onOk(() => {
    void (async () => {
      await supabase.from('matches').delete().eq('id', matchId)
      $q.notify({ color: 'negative', message: 'Match annulé' })
      await fetchMyMatches()
    })()
  })
}

const openChat = (matchId: string) => {
  activeChatMatchId.value = matchId
  isChatOpen.value = true
}

const formatDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const formatTime = (d: string) => {
  const m = d.match(/(\d{2}):(\d{2})/)
  return m ? `${m[1]}:${m[2]}` : ''
}

onMounted(() => { void fetchMyMatches() })
watch(currentTab, () => { /* Optionnel */ })
</script>

<style scoped>
.border-left-green { border-left: 5px solid #4caf50; }
</style>
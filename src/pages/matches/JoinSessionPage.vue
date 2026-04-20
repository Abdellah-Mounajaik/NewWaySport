<template>
  <q-page class="bg-grey-2 q-pa-md">
    
    <div class="row justify-center q-mb-md">
      <q-tabs 
        v-model="currentTab" 
        dense 
        class="text-grey bg-white rounded-borders shadow-1" 
        active-color="black" 
        indicator-color="black"
        style="min-width: 300px"
      >
        <q-tab name="disponibles" label="Matchs Publics" />
        <q-separator vertical inset class="q-mx-sm" />
        <q-tab name="invite" label="Rejoindre (Code)" />
      </q-tabs>
    </div>

    <div v-if="currentTab === 'invite'" class="column flex-center q-pa-md">
      <div class="text-subtitle1 q-mb-sm text-grey-8">Code du match privé</div>
      
      <div class="row full-width q-mb-md" style="max-width: 400px">
        <q-input 
          v-model="inputCode" 
          filled 
          bg-color="white"
          label="Ex: ABCDE" 
          class="col-grow q-mr-sm"
          input-class="text-uppercase text-center text-weight-bold letter-spacing"
          maxlength="5"
          @keyup.enter="previewMatchByCode"
        />
        <q-btn 
          icon="search" 
          color="black" 
          round 
          unelevated 
          :disable="inputCode.length < 5"
          @click="previewMatchByCode"
        />
      </div>
    </div>

    <div v-if="matches.length === 0" class="text-center q-pa-xl text-grey-7">
      <q-icon name="sports_soccer" size="50px" />
      <p v-if="currentTab === 'disponibles'">Aucun match public à venir.</p>
      <p v-else>Entrez un code pour trouver un match.</p>
    </div>

    <div v-else class="q-gutter-y-md">
      <q-card v-for="match in matches" :key="match.id" class="my-card shadow-1" bordered>
        <q-card-section>
          
          <div class="row justify-between items-center q-mb-md">
            <div class="text-subtitle2 text-weight-bolder text-uppercase text-grey-7">
              {{ formatDate(match.start_time) }} • {{ formatTime(match.start_time) }}
            </div>
            
            <div class="row items-center q-gutter-x-sm">
              <q-badge v-if="amIParticipant(match)" color="orange" text-color="white" label="Inscrit" />
              <q-badge v-if="match.is_private" color="purple-1" text-color="purple-9" label="🔒 Privé" />
              <q-badge v-else color="green-1" text-color="green-9" label="Public" />
            </div>
          </div>

          <div class="row q-col-gutter-sm">
            <div class="col-6 text-center">
              <div class="text-caption text-weight-bold text-grey-7 q-mb-xs">ÉQUIPE A</div>
              <div class="row justify-center q-gutter-sm">
                <div v-for="(p, i) in getTeams(match).teamA" :key="'a'+i" class="column items-center">
                  <q-btn 
                    v-if="p.isSlot" 
                    round outline icon="add" color="grey-5" size="sm" 
                    @click="joinMatch(match.id, 'A')" 
                    :disable="amIParticipant(match)"
                  />
                  <div v-else class="column items-center">
                    <q-avatar size="32px" class="shadow-1" :color="p.player_id === currentUserId ? 'orange-7' : 'green-7'" text-color="white">
                      {{ p.profiles?.first_name?.[0]?.toUpperCase() || '?' }}
                    </q-avatar>
                  </div>
                </div>
              </div>
            </div>

            <div class="col-6 text-center border-left">
              <div class="text-caption text-weight-bold text-grey-7 q-mb-xs">ÉQUIPE B</div>
              <div class="row justify-center q-gutter-sm">
                <div v-for="(p, i) in getTeams(match).teamB" :key="'b'+i" class="column items-center">
                  <q-btn 
                    v-if="p.isSlot" 
                    round outline icon="add" color="grey-5" size="sm" 
                    @click="joinMatch(match.id, 'B')" 
                    :disable="amIParticipant(match)"
                  />
                  <div v-else class="column items-center">
                    <q-avatar size="32px" class="shadow-1" :color="p.player_id === currentUserId ? 'orange-7' : 'blue-7'" text-color="white">
                      {{ p.profiles?.first_name?.[0]?.toUpperCase() || '?' }}
                    </q-avatar>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <q-separator class="q-my-md" />
          
          <div class="row justify-between items-center">
            <div>
              <div class="text-weight-bold text-subtitle1">{{ match.courts?.centres?.name || 'Centre inconnu' }}</div>
              <div class="text-caption text-weight-bold text-grey-6">
                <q-icon name="stadium" size="xs" class="q-mr-xs"/>{{ match.courts?.name || 'Terrain ?' }}
              </div>
            </div>
            
            <div class="text-h6 text-weight-bolder text-green-8">
              {{ match.courts?.price_per_hour ? match.courts.price_per_hour + '€ /h' : '?' }}
            </div>
            
          </div>

        </q-card-section>
      </q-card>
    </div>

  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'

interface Profile { first_name: string; id?: string } 
interface Participant { isSlot?: boolean; team?: string; player_id?: string; profiles?: Profile; }
interface Match {
  id: string; start_time: string; is_private: boolean; access_code?: string; creator_id?: string;
  // 🚨 AJOUT DE sport_type ET price_per_hour ICI 🚨
  courts: { name: string; sport_type: string; price_per_hour: number; centres: { name: string; address: string } };
  participants: Participant[];
}

const $q = useQuasar()
const router = useRouter()
const matches = ref<Match[]>([])
const currentTab = ref('disponibles')
const inputCode = ref('')
const currentUserId = ref('')

const amIParticipant = (match: Match) => {
  return match.participants && match.participants.some(p => p.player_id === currentUserId.value)
}

const formatDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
const formatTime = (d: string) => {
  const m = d.match(/(\d{2}):(\d{2})/)
  return m ? `${m[1]}:${m[2]}` : ''
}

// --- FONCTIONS CLÉS ---

const fetchMatches = async () => {
  matches.value = [] 
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  currentUserId.value = user.id
  
  const now = new Date().toISOString()

  if (currentTab.value === 'disponibles') {
    $q.loading.show()
    
    // 🚨 AJOUT DE sport_type ET price_per_hour DANS LA REQUÊTE 🚨
    const { data, error } = await supabase
      .from('matches')
      .select(`
        *, 
        courts(name, sport_type, price_per_hour, centres(name, address)), 
        participants:match_participants( 
           player_id, 
           team, 
           profiles!fk_participant_profile(first_name) 
        )
      `)
      .eq('is_private', false)    
      .gt('start_time', now)      
      .order('start_time', { ascending: true })

    $q.loading.hide()

    if (error) {
      console.error("ERREUR:", error)
      $q.notify({ color: 'negative', message: error.message })
    } else if (data) {
      matches.value = data as unknown as Match[]
    }
  } else {
    matches.value = []
  }
}

const previewMatchByCode = async () => {
  if (inputCode.value.length < 3) return
  const codeUpper = inputCode.value.toUpperCase().trim()
  $q.loading.show()

  // 🚨 AJOUT DE sport_type ET price_per_hour DANS LA REQUÊTE 🚨
  const { data: matchFound, error } = await supabase
    .from('matches')
    .select(`
      *, 
      courts(name, sport_type, price_per_hour, centres(name, address)), 
      participants:match_participants( 
         player_id, 
         team, 
         profiles!fk_participant_profile(first_name) 
      )
    `)
    .eq('access_code', codeUpper)
    .single()

  $q.loading.hide()

  if (error || !matchFound) {
    $q.notify({ color: 'warning', message: 'Code incorrect' })
    matches.value = []
    return
  }
  
  const match = matchFound as unknown as Match
  if (new Date(match.start_time) < new Date()) {
    $q.notify({ color: 'negative', message: 'Match terminé !' })
    return
  }

  matches.value = [match]
  $q.notify({ color: 'positive', icon: 'search', message: 'Match trouvé !' })
}

const joinMatch = async (matchId: string, teamChoice: string) => {
  if (!currentUserId.value) return $q.notify('Connectez-vous')
  $q.loading.show({ message: 'Inscription...' })

  const { error } = await supabase.from('match_participants').insert({ 
    match_id: matchId, 
    player_id: currentUserId.value, 
    team: teamChoice,
    status: 'confirmed'
  })

  $q.loading.hide()

  if (!error) {
    $q.notify({ color: 'positive', message: `Match rejoint !` })
    matches.value = [] 
    inputCode.value = ''
    void router.push('/my-matches') 
  } else {
    $q.notify({ color: 'negative', message: 'Impossible de rejoindre.' })
  }
}

// 🚨 FONCTION ADAPTATIVE (PADEL 2vs2 / FIVE 5vs5) 🚨
const getTeams = (match: Match) => {
  const parts = match.participants || []
  const teamA = parts.filter(p => p.team === 'A' || (!p.team && parts.indexOf(p) % 2 === 0))
  const teamB = parts.filter(p => p.team === 'B' || (!p.team && parts.indexOf(p) % 2 !== 0))
  
  const sport = match.courts?.sport_type?.toLowerCase()
  const maxPlayersPerTeam = sport === 'padel' ? 2 : 5;

  while (teamA.length < maxPlayersPerTeam) teamA.push({ isSlot: true })
  while (teamB.length < maxPlayersPerTeam) teamB.push({ isSlot: true })
  
  return { teamA, teamB }
}

onMounted(() => { void fetchMatches() })
watch(currentTab, fetchMatches)
</script>

<style scoped>
.letter-spacing { letter-spacing: 5px; font-size: 1.2em; }
.rounded-borders { border-radius: 8px; }
.border-left { border-left: 1px solid #e0e0e0; }
</style>
<template>
  <q-page class="bg-grey-1 q-pa-md">
    <div class="text-h5 text-weight-bolder q-mb-md">Créer une session</div>

    <div v-if="fromGroupName" class="bg-green-1 text-green-9 q-pa-sm rounded-borders q-mb-md flex items-center shadow-1">
      <q-icon name="group" size="sm" class="q-mr-sm" />
      <div>
        <strong>{{ fromGroupName }}</strong>
        <div class="text-caption">Les membres seront invités (ils choisiront leur équipe).</div>
      </div>
    </div>

    <q-select 
      v-model="selectedCentre" 
      :options="centres" 
      option-label="name" 
      label="Choisir un centre" 
      filled 
      class="q-mb-md" 
      @update:model-value="onCentreChange" 
    />

    <q-select 
      v-if="courts.length > 0" 
      v-model="selectedCourt" 
      :options="courts" 
      option-label="name" 
      label="Terrain disponible" 
      filled 
      class="q-mb-md" 
      @update:model-value="checkAvailability" 
    />

    <div v-if="selectedCourt" class="q-gutter-sm">
      
      <q-input filled v-model="matchDate" mask="##/##/####" label="Date du match">
        <template v-slot:append>
          <q-icon name="event" class="cursor-pointer">
            <q-popup-proxy cover transition-show="scale" transition-hide="scale">
              <q-date v-model="matchDate" mask="DD/MM/YYYY" :options="dateOptions" color="green-7" />
            </q-popup-proxy>
          </q-icon>
        </template>
      </q-input>

      <div class="q-mt-md">
        <div class="text-subtitle2 q-mb-sm">Visibilité</div>
        <q-btn-toggle 
          v-model="isPrivate" 
          spread 
          no-caps 
          rounded 
          unelevated 
          toggle-color="grey-9" 
          color="white" 
          text-color="black"
          :options="[{label: 'Public 🌍', value: false}, {label: 'Privé (Code) 🔒', value: true}]" 
        />
      </div>

      <div class="q-mt-md">
        <div class="text-subtitle2 q-mb-sm">Je rejoins quelle équipe ?</div>
        <div class="row q-gutter-md">
          <q-btn 
            class="col" 
            :color="userTeamChoice === 'A' ? 'green-7' : 'white'" 
            :text-color="userTeamChoice === 'A' ? 'white' : 'black'"
            label="Équipe A" 
            icon="group"
            @click="userTeamChoice = 'A'"
            push
          />
          <q-btn 
            class="col" 
            :color="userTeamChoice === 'B' ? 'blue-7' : 'white'" 
            :text-color="userTeamChoice === 'B' ? 'white' : 'black'"
            label="Équipe B" 
            icon="group"
            @click="userTeamChoice = 'B'"
            push
          />
        </div>
      </div>

      <div class="text-subtitle2 q-mt-md" v-if="selectedCentre && availableSlots.length > 0">
        Heures disponibles pour ce jour
      </div>
      
      <div class="row q-gutter-sm">
        <q-btn 
          v-for="slot in availableSlots" 
          :key="slot.time" 
          :label="slot.time" 
          :unelevated="selectedHour === slot.time" 
          :outline="selectedHour !== slot.time"
          :disable="slot.isBooked" 
          :color="slot.isBooked ? 'grey-4' : 'green-7'" 
          class="q-px-md" 
          @click="selectedHour = slot.time" 
        />
        
        <div v-if="availableSlots.length === 0 && selectedCentre" class="text-negative text-weight-bold q-pa-sm full-width text-center border-dashed">
          <q-icon name="do_not_disturb_on" size="sm" class="q-mr-sm"/> Le centre est fermé à cette date.
        </div>
      </div>

      <q-btn 
        label="Confirmer et Créer" 
        color="black" 
        class="full-width q-mt-xl q-py-md text-weight-bold shadow-2" 
        rounded 
        :disable="!selectedHour" 
        @click="void createMatch()" 
      />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'
import { useRoute, useRouter } from 'vue-router'

// --- TYPES ---
interface DailySchedule {
  open: number;
  close: number;
  isOpen: boolean;
}

interface Centre { 
  id: string; 
  name: string;
  schedule?: Record<string, DailySchedule>; // Le JSON du planning
}
interface Court { id: string; name: string; centre_id: string }
interface MemberRow { user_id: string }

const $q = useQuasar()
const route = useRoute()
const router = useRouter()

const centres = ref<Centre[]>([])
const courts = ref<Court[]>([])
const selectedCentre = ref<Centre | null>(null)
const selectedCourt = ref<Court | null>(null)
const isPrivate = ref(false) 
const userTeamChoice = ref('A') 

const groupId = route.query.groupId as string | null
const fromGroupName = ref('')
const groupMembersIds = ref<string[]>([])

const getTodayString = () => {
  const d = new Date()
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${day}/${month}/${year}`
}

const matchDate = ref(getTodayString())
const selectedHour = ref('')
const bookedSlots = ref<string[]>([])

// Planning par défaut de secours si le centre n'a rien configuré
const defaultSchedule: Record<string, DailySchedule> = {
  "1": { open: 16, close: 1, isOpen: true },
  "2": { open: 16, close: 1, isOpen: true },
  "3": { open: 16, close: 1, isOpen: true },
  "4": { open: 16, close: 1, isOpen: true },
  "5": { open: 16, close: 1, isOpen: true },
  "6": { open: 10, close: 1, isOpen: true },
  "0": { open: 10, close: 23, isOpen: true }
}

// Récupère les horaires du jour en sécurité
const getDaySchedule = (dayIndex: string): DailySchedule => {
  // 1. On cherche d'abord dans les horaires du centre sélectionné
  const centerSchedule = selectedCentre.value?.schedule?.[dayIndex]
  if (centerSchedule) return centerSchedule

  // 2. Sinon on cherche dans notre planning par défaut
  const defaultDay = defaultSchedule[dayIndex]
  if (defaultDay) return defaultDay

  // 3. Fallback ultime (Si vraiment l'ordinateur panique, on renvoie ça)
  return { open: 16, close: 1, isOpen: true }
}
const getTodayForQuasar = () => {
  const d = new Date()
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
}

// 🚨 FONCTION INTELLIGENTE POUR LE CALENDRIER 🚨
const dateOptions = (dateStr: string) => {
  // 1. On bloque si c'est dans le passé
  if (dateStr < getTodayForQuasar()) return false

  // 2. On bloque si le centre a déclaré ce jour comme "Fermé"
  if (selectedCentre.value) {
    const [year, month, day] = dateStr.split('/')
    // On trouve le jour de la semaine (0 = Dimanche, 1 = Lundi, etc.)
    const dayOfWeek = String(new Date(Number(year), Number(month) - 1, Number(day)).getDay())
    
    const daySchedule = getDaySchedule(dayOfWeek)
    if (!daySchedule.isOpen) {
      return false // Le jour est grisé !
    }
  }
  
  return true
}

// 🚨 CRÉATION DES HORAIRES DYNAMIQUES SELON LE JOUR SÉLECTIONNÉ 🚨
const availableSlots = computed(() => {
  if (!selectedCentre.value) return []

  const now = new Date() 
  const [day, month, year] = matchDate.value.split('/').map(Number) as [number, number, number]
  
  // Quel jour de la semaine a été sélectionné ?
  const dayOfWeek = String(new Date(year, month - 1, day).getDay())
  const daySchedule = getDaySchedule(dayOfWeek)

  // Si fermé, on ne renvoie aucun bouton d'heure
  if (!daySchedule.isOpen) return []

  // On fabrique les créneaux pour ce jour précis
  const slots = []
  let current = daySchedule.open
  while (current !== daySchedule.close) {
    slots.push(`${String(current).padStart(2, '0')}:00`)
    current = (current + 1) % 24 
  }

  // On vérifie si l'heure est passée ou déjà réservée
  return slots.map(slot => {
    const [hour, minute] = slot.split(':').map(Number) as [number, number]
    
    let actualDay = day
    if (hour >= 0 && hour <= 5) { // Sécurité pour toutes les heures de nuit (00h, 01h, etc.)
      actualDay += 1
    }
    
    const slotDateTime = new Date(year, month - 1, actualDay, hour, minute)
    const isPast = slotDateTime < now

    return { 
      time: slot, 
      isBooked: bookedSlots.value.includes(slot) || isPast 
    }
  })
})

const generateCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let result = ''
  for (let i = 0; i < 5; i++) result += chars.charAt(Math.floor(Math.random() * chars.length))
  return result
}

const checkAvailability = async () => {
  if (!selectedCourt.value || !matchDate.value) return
  
  // On remet l'heure à zéro quand on change de date !
  selectedHour.value = ''

  const [day, month, year] = matchDate.value.split('/')
  const dateFormatted = `${year}-${month}-${day}`
  
  const { data } = await supabase
    .from('matches')
    .select('start_time')
    .eq('court_id', selectedCourt.value.id)
    .gte('start_time', `${dateFormatted} 00:00:00`)
    .lte('start_time', `${dateFormatted} 23:59:59`)
  
  if (data) {
    const rawMatches = data as { start_time: string }[]
    bookedSlots.value = rawMatches.map(m => {
      const match = m.start_time.match(/(\d{2}):(\d{2})/)
      return match ? `${match[1]}:00` : ''
    })
  }
}

const createMatch = async () => {
  if (!selectedCourt.value || !selectedHour.value) return
  $q.loading.show()
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Non connecté')

    const [day, month, year] = matchDate.value.split('/')
    const startTime = `${year}-${month}-${day} ${selectedHour.value}:00`
    const accessCode = isPrivate.value ? generateCode() : null

    const { data: newMatch, error: matchError } = await supabase
      .from('matches')
      .insert({
        creator_id: user.id, 
        court_id: selectedCourt.value.id, 
        start_time: startTime, 
        max_players: 10, 
        status: 'ouvert', 
        is_private: isPrivate.value, 
        access_code: accessCode,
      })
      .select()
      .single()

    if (matchError) throw matchError

    const participantsToAdd = []
    participantsToAdd.push({
      match_id: newMatch.id,
      player_id: user.id,
      status: 'confirmed',
      team: userTeamChoice.value 
    })

    if (groupMembersIds.value.length > 0) {
      const otherMembers = groupMembersIds.value.filter(id => id !== user.id)
      otherMembers.forEach(memberId => {
        participantsToAdd.push({
          match_id: newMatch.id,
          player_id: memberId,
          status: 'invited',
          team: null
        })
      })
    }

    const { error: partError } = await supabase
      .from('match_participants')
      .upsert(participantsToAdd, { onConflict: 'match_id, player_id', ignoreDuplicates: true })

    if (partError) console.error("Erreur Ajout Participants:", partError)

    $q.loading.hide()

    const finishRedirect = () => {
        if (groupId) void router.push(`/group-chat/${groupId}`)
        else void router.push('/my-matches')
    }

    if (groupId) $q.notify({ color: 'positive', icon: 'group', message: `Invitations envoyées !` })

    if (isPrivate.value && accessCode) {
      $q.dialog({
        title: 'Match Privé Créé !',
        message: `<div class="text-center"><p>Voici le code d'accès :</p><div class="text-h3 text-weight-bold text-primary q-my-md border-primary" style="border: 2px dashed #1976D2; padding: 10px; background: #E3F2FD; letter-spacing: 5px;">${accessCode}</div><p class="text-caption text-grey">Code copiable.</p></div>`,
        html: true,
        ok: { label: "OK", color: 'black', rounded: true }
      }).onOk(() => finishRedirect())
    } else {
      $q.notify({ color: 'positive', message: 'Match public créé !' })
      finishRedirect()
    }

  } catch (err: unknown) {
    $q.loading.hide()
    const msg = err instanceof Error ? err.message : 'Erreur inconnue'
    $q.notify({ color: 'negative', message: 'Erreur: ' + msg })
  }
}

const onCentreChange = async (centre: Centre | null) => {
  selectedCourt.value = null
  selectedHour.value = ''
  
  if (!centre) return

  const { data } = await supabase.from('courts').select('*').eq('centre_id', centre.id)
  if (data) courts.value = data as Court[]
}

onMounted(async () => {
  // On récupère bien les centres avec leur schedule JSON
  const { data } = await supabase.from('centres').select('*')
  if (data) centres.value = data as Centre[]

  if (groupId) {
    const { data: g } = await supabase.from('groups').select('name').eq('id', groupId).single()
    if (g) fromGroupName.value = g.name

    const { data: m } = await supabase.from('group_members').select('user_id').eq('group_id', groupId)
    if (m) {
      const members = m as MemberRow[]
      groupMembersIds.value = members.map(row => row.user_id)
      isPrivate.value = true 
    }
  }
})

// On relance la vérification à chaque fois que la date change !
watch(matchDate, checkAvailability)
</script>

<style scoped>
.border-dashed {
  border: 2px dashed #ff4c4c;
  background-color: #fff0f0;
  border-radius: 8px;
}
</style>
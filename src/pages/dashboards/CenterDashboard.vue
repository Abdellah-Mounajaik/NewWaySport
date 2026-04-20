<template>
  <q-page class="q-pa-lg bg-grey-1">
    
    <div class="row items-center justify-between q-mb-md">
      <div>
        <h1 class="text-h4 text-weight-bolder q-my-none text-dark">Panel Gérant</h1>
        <p class="text-subtitle1 text-grey-7 q-mt-xs" v-if="myCenter">
          {{ myCenter.name }} - {{ myCenter.city }}
        </p>
      </div>
      <q-btn icon="logout" flat round color="dark" @click="handleLogout" />
    </div>

    <div v-if="!loading && !myCenter" class="text-center q-pa-xl bg-white border-dashed rounded-borders q-mt-xl">
      <q-icon name="hourglass_empty" size="xl" color="warning" class="q-mb-md" />
      <h2 class="text-h5 text-weight-bold">Centre en attente</h2>
      <p class="text-grey-7">L'administrateur ne vous a pas encore attribué de complexe sportif. Revenez plus tard !</p>
    </div>

    <div v-if="myCenter">
      <q-card flat bordered class="bg-white q-mb-lg">
        <q-tabs
          v-model="activeTab"
          dense
          class="text-grey-7"
          active-color="primary"
          indicator-color="primary"
          align="justify"
          narrow-indicator
        >
          <q-tab name="planning" icon="event" label="Planning des matchs" />
          <q-tab name="terrains" icon="stadium" label="Gestion des terrains" />
          <q-tab name="settings" icon="schedule" label="Horaires d'ouverture" />
        </q-tabs>

        <q-separator />

        <q-tab-panels v-model="activeTab" animated class="bg-transparent">
          
          <q-tab-panel name="planning" class="q-pa-none">
            <q-table
              title="Réservations"
              :rows="reservations"
              :columns="columns"
              row-key="id"
              flat
              :loading="loading"
              no-data-label="Aucun match prévu sur vos terrains"
            >
              <template v-slot:body-cell-pitch="props">
                <q-td :props="props">
                  <q-badge color="primary" outline class="text-weight-bold">
                    {{ props.row.pitch }}
                  </q-badge>
                </q-td>
              </template>
            </q-table>
          </q-tab-panel>

          <q-tab-panel name="terrains" class="q-pa-md">
            <div class="row items-center justify-between q-mb-md">
              <h2 class="text-h6 q-my-none text-dark">Mes Terrains ({{ myCourts.length }})</h2>
              <q-btn label="Ajouter un terrain" icon="add" color="primary" unelevated rounded @click="showAddCourtsDialog = true" />
            </div>

            <q-list bordered separator class="rounded-borders bg-white">
              <q-item v-for="court in myCourts" :key="court.id" class="q-py-md">
                <q-item-section avatar>
                  <q-avatar color="grey-2" text-color="dark" icon="sports_soccer" />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="text-weight-bold text-dark">{{ court.name }}</q-item-label>
                  <q-item-label caption class="text-grey-7 text-uppercase">{{ court.sport_type }}</q-item-label>
                </q-item-section>
                
                <q-item-section side>
                  <div class="row items-center q-gutter-sm">
                    <q-badge color="positive" class="text-weight-bold q-pa-sm">
                      {{ court.price_per_hour }} € / heure
                    </q-badge>
                    <q-btn flat round color="negative" icon="delete" size="sm" @click="confirmDeleteCourt(court)">
                      <q-tooltip>Supprimer ce terrain</q-tooltip>
                    </q-btn>
                  </div>
                </q-item-section>
              </q-item>
              
              <q-item v-if="myCourts.length === 0" class="text-center text-grey-5">
                <q-item-section>Vous n'avez pas encore configuré de terrains.</q-item-section>
              </q-item>
            </q-list>
          </q-tab-panel>

          <q-tab-panel name="settings" class="q-pa-md">
            <h2 class="text-h6 q-my-none text-dark q-mb-md">Planning Hebdomadaire</h2>
            <q-card bordered flat class="q-pa-md bg-white">
              
              <div v-for="day in weekDays" :key="day.key" class="row items-center q-mb-sm q-col-gutter-md">
                
                <div class="col-12 col-md-3 text-weight-bold text-dark text-uppercase">
                  {{ day.name }}
                </div>
                
                <div class="col-12 col-md-3">
                  <q-toggle v-model="scheduleForm[day.key].isOpen" label="Ouvert" color="positive" />
                </div>
                
                <div class="col-6 col-md-3" v-if="scheduleForm[day.key].isOpen">
                  <q-select v-model="scheduleForm[day.key].open" :options="hourOptions" label="Ouverture" dense outlined emit-value map-options color="primary" />
                </div>
                
                <div class="col-6 col-md-3" v-if="scheduleForm[day.key].isOpen">
                  <q-select v-model="scheduleForm[day.key].close" :options="hourOptions" label="Fermeture" dense outlined emit-value map-options color="primary" />
                </div>
                
                <div class="col-12 col-md-6 text-grey-6 text-italic flex items-center" v-else>
                  <q-icon name="do_not_disturb_on" class="q-mr-sm" size="sm"/> Centre fermé ce jour-là
                </div>

                <q-separator class="col-12 q-my-sm" v-if="day.key !== '0'" />
              </div>

              <div class="row justify-end q-mt-lg">
                <q-btn 
                  color="black" 
                  unelevated 
                  rounded
                  size="md"
                  label="Enregistrer le planning" 
                  icon="save"
                  :loading="isSavingHours"
                  @click="void updateCenterHours()" 
                />
              </div>
            </q-card>
          </q-tab-panel>

        </q-tab-panels>
      </q-card>
    </div>

    <q-dialog v-model="showAddCourtsDialog">
      <q-card class="q-pa-md" style="min-width: 350px">
        <q-card-section>
          <div class="text-h6 text-primary text-weight-bold">Nouveau terrain</div>
          <div class="text-caption text-grey-7">Quel type de terrain voulez-vous ajouter ?</div>
        </q-card-section>

        <q-card-section class="q-gutter-md">
          <q-select 
            v-model="newCourts.sportType" 
            :options="filteredSports" 
            label="Type de sport (ex: five, padel)" 
            outlined 
            color="primary" 
            use-input 
            new-value-mode="add-unique" 
            @filter="filterSports"
          />
          <q-input v-model.number="newCourts.pricePerHour" type="number" label="Prix par heure (€)" outlined color="primary" min="0" />
        </q-card-section>

        <q-card-actions align="right" class="text-primary">
          <q-btn flat label="Annuler" v-close-popup />
          <q-btn unelevated color="primary" label="Créer le terrain" @click="generateCourts" :loading="isSubmitting" />
        </q-card-actions>
      </q-card>
    </q-dialog>

  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useQuasar, date } from 'quasar'
import { supabase } from 'src/boot/supabase'
import { useRouter } from 'vue-router'

const $q = useQuasar()
const router = useRouter()

// --- TYPES ---
interface Reservation { id: string; player: string; date: string; time: string; pitch: string }

interface RawMatch { 
  id: string; 
  start_time: string; 
  creator: { first_name: string | null; last_name: string | null } | null; 
  court: { name: string | null; centre_id?: string | null } | null; 
}

interface DailySchedule {
  open: number;
  close: number;
  isOpen: boolean;
}

// Clés strictes pour rassurer TypeScript
type DayKey = '0' | '1' | '2' | '3' | '4' | '5' | '6';

interface Center {
  id: string
  name: string
  address: string
  city: string
  schedule: Record<DayKey, DailySchedule> 
}

interface Court { id: string; name: string; sport_type: string; price_per_hour: number }

// --- ÉTATS ---
const activeTab = ref('planning') 
const loading = ref(false)
const isSubmitting = ref(false)
const isSavingHours = ref(false)

const myCenter = ref<Center | null>(null)
const reservations = ref<Reservation[]>([])
const myCourts = ref<Court[]>([])

// --- PLANNING ---
const weekDays: { key: DayKey; name: string }[] = [
  { key: '1', name: 'Lundi' },
  { key: '2', name: 'Mardi' },
  { key: '3', name: 'Mercredi' },
  { key: '4', name: 'Jeudi' },
  { key: '5', name: 'Vendredi' },
  { key: '6', name: 'Samedi' },
  { key: '0', name: 'Dimanche' }
]

const defaultSchedule: Record<DayKey, DailySchedule> = {
  "1": { open: 16, close: 1, isOpen: true },
  "2": { open: 16, close: 1, isOpen: true },
  "3": { open: 16, close: 1, isOpen: true },
  "4": { open: 16, close: 1, isOpen: true },
  "5": { open: 16, close: 1, isOpen: true },
  "6": { open: 10, close: 1, isOpen: true },
  "0": { open: 10, close: 23, isOpen: true }
}

const scheduleForm = ref<Record<DayKey, DailySchedule>>(JSON.parse(JSON.stringify(defaultSchedule)))

const hourOptions = Array.from({ length: 24 }, (_, i) => ({
  label: `${String(i).padStart(2, '0')}:00`,
  value: i
}))

const showAddCourtsDialog = ref(false)
const newCourts = ref({ sportType: '', pricePerHour: null as number | null })
const existingSports = ref<string[]>([])
const filteredSports = ref<string[]>([])

const columns = [
  { name: 'player', label: 'Organisateur', field: 'player', align: 'left' as const, sortable: true },
  { name: 'date', label: 'Date', field: 'date', align: 'left' as const, sortable: true },
  { name: 'time', label: 'Heure', field: 'time', align: 'left' as const },
  { name: 'pitch', label: 'Terrain', field: 'pitch', align: 'center' as const }
]

// --- CHARGEMENT ---
const fetchData = async () => {
  loading.value = true
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: centerData, error: centerError } = await supabase
      .from('centres')
      .select('id, name, address, city, schedule')
      .eq('manager_id', user.id)
      .single()

    if (centerError || !centerData) {
      loading.value = false
      return
    }

    myCenter.value = centerData as Center
    
    // Fusionne avec le défaut si le centre a déjà sauvegardé son planning
    if (centerData.schedule) {
      scheduleForm.value = { ...defaultSchedule, ...(centerData.schedule as Record<DayKey, DailySchedule>) }
    }

    const { data: courtsData } = await supabase
      .from('courts')
      .select('id, name, sport_type, price_per_hour')
      .eq('centre_id', myCenter.value.id)
      .order('name', { ascending: true })
      
    if (courtsData) myCourts.value = courtsData as Court[]

    const { data: matchesData } = await supabase
      .from('matches')
      .select(`
        id, start_time,
        creator:profiles!matches_creator_id_fkey (first_name, last_name),
        court:courts!inner (name, centre_id)
      `)
      .eq('court.centre_id', myCenter.value.id)
      .order('start_time', { ascending: true })

    if (matchesData) {
      const matches = matchesData as unknown as RawMatch[]
      reservations.value = matches.map((match) => {
        const matchDate = new Date(match.start_time)
        return {
          id: match.id,
          player: `${match.creator?.first_name || ''} ${match.creator?.last_name || ''}`.trim() || 'Inconnu',
          date: date.formatDate(matchDate, 'DD/MM/YYYY'),
          time: date.formatDate(matchDate, 'HH:mm'),
          pitch: match.court?.name || 'Non assigné'
        }
      })
    }

    const { data: sportsData } = await supabase.from('courts').select('sport_type')
    if (sportsData) {
      const uniqueSports = new Set(sportsData.map(c => c.sport_type))
      existingSports.value = Array.from(uniqueSports).filter(s => s) as string[]
    }

  } catch (error: unknown) { 
    console.error(error)
  } finally {
    loading.value = false
  }
}

// 🚨 API : SAUVEGARDER LE JSON DANS SUPABASE 🚨
const updateCenterHours = async () => {
  if (!myCenter.value) return
  isSavingHours.value = true

  const { error } = await supabase
    .from('centres')
    .update({
      schedule: scheduleForm.value 
    })
    .eq('id', myCenter.value.id)

  isSavingHours.value = false

  if (error) {
    console.error(error)
    $q.notify({ color: 'negative', message: "Erreur lors de la sauvegarde du planning." })
  } else {
    $q.notify({ color: 'positive', icon: 'check', message: 'Planning hebdomadaire mis à jour !' })
    myCenter.value.schedule = scheduleForm.value
  }
}

const filterSports = (val: string, update: (callback: () => void) => void) => {
  update(() => {
    if (val === '') filteredSports.value = existingSports.value
    else filteredSports.value = existingSports.value.filter(v => v.toLowerCase().indexOf(val.toLowerCase()) > -1)
  })
}

const generateCourts = async () => {
  if (!myCenter.value || !newCourts.value.sportType || newCourts.value.pricePerHour === null) return
  isSubmitting.value = true

  const existingSameSportCourts = myCourts.value.filter(c => c.sport_type === newCourts.value.sportType.toLowerCase())
  const newIndex = existingSameSportCourts.length + 1

  const newCourtInsert = {
    centre_id: myCenter.value.id,
    name: `Terrain ${newCourts.value.sportType.toUpperCase()} ${newIndex}`,
    sport_type: newCourts.value.sportType.toLowerCase(),
    price_per_hour: newCourts.value.pricePerHour
  }

  const { error } = await supabase.from('courts').insert([newCourtInsert])
  isSubmitting.value = false

  if (error) {
    $q.notify({ color: 'negative', message: 'Erreur lors de la création.' })
  } else {
    $q.notify({ color: 'positive', message: 'Terrain ajouté avec succès !' })
    showAddCourtsDialog.value = false
    newCourts.value = { sportType: '', pricePerHour: null }
    await fetchData() 
  }
}

const confirmDeleteCourt = (court: Court) => {
  $q.dialog({
    title: 'Supprimer ce terrain ?',
    message: `Êtes-vous sûr de vouloir supprimer définitivement le "${court.name}" ?`,
    cancel: true,
    persistent: true
  }).onOk(() => { void deleteCourt(court.id) })
}

const deleteCourt = async (courtId: string) => {
  $q.loading.show()
  const { error } = await supabase.from('courts').delete().eq('id', courtId)
  $q.loading.hide()

  if (error) {
    $q.notify({ color: 'negative', message: "Erreur lors de la suppression." })
  } else {
    $q.notify({ color: 'positive', message: 'Terrain supprimé avec succès !' })
    await fetchData() 
  }
}

const handleLogout = async () => {
  await supabase.auth.signOut()
  void router.push('/login')
}

onMounted(() => { void fetchData() })
</script>

<style scoped>
.border-dashed {
  border: 2px dashed #ccc;
}
</style>
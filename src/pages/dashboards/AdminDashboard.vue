<template>
  <q-page class="bg-black text-white q-pa-lg">
    
    <div class="row items-center justify-between q-mb-xl">
      <div class="row items-center">
        <q-btn 
          v-if="currentView !== 'home'" 
          icon="arrow_back" 
          flat 
          round 
          color="white" 
          class="q-mr-sm"
          @click="currentView = 'home'" 
        />
        <h1 class="text-h4 text-weight-bold q-my-none">Panel Admin</h1>
      </div>
      <q-btn icon="logout" flat round color="white" @click="handleLogout" />
    </div>

    <div v-if="currentView === 'home'" class="column q-gutter-y-md">
      <q-card dark bordered class="bg-grey-10 cursor-pointer" v-ripple @click="currentView = 'users'">
        <q-card-section class="row items-center no-wrap">
          <q-avatar color="primary" text-color="black" icon="group" size="lg" class="q-mr-md" />
          <div>
            <div class="text-h6 text-weight-bold">Gestion des Rôles</div>
            <div class="text-grey-5">Gérer tous les utilisateurs ({{ allProfiles.length }})</div>
          </div>
          <q-space />
          <q-icon name="chevron_right" size="md" color="grey-5" />
        </q-card-section>
      </q-card>

      <q-card dark bordered class="bg-grey-10 cursor-pointer" v-ripple @click="currentView = 'centers'">
        <q-card-section class="row items-center no-wrap">
          <q-avatar color="secondary" text-color="white" icon="stadium" size="lg" class="q-mr-md" />
          <div>
            <div class="text-h6 text-weight-bold">Voir les Centres</div>
            <div class="text-grey-5">Gérer les complexes sportifs ({{ centersList.length }})</div>
          </div>
          <q-space />
          <q-icon name="chevron_right" size="md" color="grey-5" />
        </q-card-section>
      </q-card>

      <q-card dark bordered class="bg-grey-10 cursor-pointer" v-ripple @click="currentView = 'addCenter'">
        <q-card-section class="row items-center no-wrap">
          <q-avatar color="positive" text-color="white" icon="add_business" size="lg" class="q-mr-md" />
          <div>
            <div class="text-h6 text-weight-bold">Ajouter un Centre</div>
            <div class="text-grey-5">Créer un complexe multi-sports</div>
          </div>
          <q-space />
          <q-icon name="chevron_right" size="md" color="grey-5" />
        </q-card-section>
      </q-card>
    </div>

    <div v-if="currentView === 'users'">
      <h2 class="text-h5 q-mb-md">Liste des Utilisateurs</h2>
      <q-list dark bordered separator class="rounded-borders bg-grey-10">
        <q-item v-for="user in allProfiles" :key="user.id" class="q-py-md">
          <q-item-section avatar>
            <q-avatar :color="user.role === 'admin' ? 'negative' : (user.role === 'centre' ? 'warning' : 'primary')" text-color="black" size="lg">
              {{ user.first_name?.charAt(0).toUpperCase() || 'U' }}
            </q-avatar>
          </q-item-section>
          
          <q-item-section>
            <q-item-label class="text-weight-bold text-subtitle1">
              <span v-if="user.first_name && user.first_name.toLowerCase() !== 'utilisateur'">
                {{ user.first_name }} {{ user.last_name }}
              </span>
              <span v-else class="text-italic text-grey-5">Utilisateur (Nom non renseigné)</span>
            </q-item-label>
            <q-item-label caption class="text-grey-4 q-mt-xs">
              <span v-if="user.phone"><q-icon name="phone" size="xs" /> {{ user.phone }}</span>
            </q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-btn-dropdown 
              :color="user.role === 'admin' ? 'negative' : (user.role === 'centre' ? 'warning' : 'grey-8')" 
              outline 
              size="sm" 
              :label="user.role" 
              class="text-uppercase"
            >
              <q-list class="bg-grey-10 text-white">
                <q-item clickable v-close-popup @click="changeUserRole(user.id, 'joueur')" v-if="user.role !== 'joueur'">
                  <q-item-section>Rétrograder en Joueur</q-item-section>
                </q-item>
                <q-item clickable v-close-popup @click="changeUserRole(user.id, 'centre')" v-if="user.role !== 'centre'">
                  <q-item-section class="text-warning">Promouvoir Gérant (Centre)</q-item-section>
                </q-item>
                <q-item clickable v-close-popup @click="changeUserRole(user.id, 'admin')" v-if="user.role !== 'admin'">
                  <q-item-section class="text-negative">Nommer Admin</q-item-section>
                </q-item>
              </q-list>
            </q-btn-dropdown>
          </q-item-section>
        </q-item>
        
        <q-item v-if="allProfiles.length === 0" class="text-center text-grey-5">
          <q-item-section>Aucun utilisateur trouvé</q-item-section>
        </q-item>
      </q-list>
    </div>

    <div v-if="currentView === 'centers'">
      <h2 class="text-h5 q-mb-md">Liste des Centres Partenaires</h2>
      <q-list dark bordered separator class="rounded-borders bg-grey-10">
        <q-item v-for="center in centersList" :key="center.id" class="q-py-md">
          <q-item-section avatar>
            <q-avatar color="secondary" text-color="white" icon="stadium" size="lg" />
          </q-item-section>
          <q-item-section>
            <q-item-label class="text-weight-bold text-subtitle1">
              {{ center.name }}
            </q-item-label>
            <q-item-label caption class="text-grey-4 q-mt-xs">
              <q-icon name="place" size="xs" class="q-mr-xs" /> {{ center.address }}, {{ center.city }}
            </q-item-label>
            <q-item-label caption class="text-primary q-mt-xs" v-if="center.manager">
              <q-icon name="person" size="xs" class="q-mr-xs" /> 
              Gérant: {{ center.manager.first_name && center.manager.first_name.toLowerCase() !== 'utilisateur' ? center.manager.first_name : 'Non renseigné' }}
            </q-item-label>
          </q-item-section>

          <q-item-section side>
            <div class="row items-center q-gutter-sm">
              <q-badge color="positive" class="text-weight-bold q-pa-sm">
                {{ center.courts ? center.courts.length : 0 }} Terrains
              </q-badge>
              <q-btn 
                flat 
                round 
                color="negative" 
                icon="delete" 
                size="sm" 
                @click="confirmDeleteCenter(center)"
              >
                <q-tooltip>Supprimer ce centre</q-tooltip>
              </q-btn>
            </div>
          </q-item-section>
        </q-item>
        
        <q-item v-if="centersList.length === 0" class="text-center text-grey-5">
          <q-item-section>Aucun centre partenaire pour le moment.</q-item-section>
        </q-item>
      </q-list>
    </div>

    <div v-if="currentView === 'addCenter'">
      <h2 class="text-h5 q-mb-md">Créer un Centre et ses Terrains</h2>
      <q-card dark bordered class="bg-grey-10 q-pa-md">
        <q-form @submit.prevent="submitCenter" class="q-gutter-md">
          
          <div class="text-h6 text-positive q-mt-sm">1. Infos du Complexe</div>
          <q-input v-model="centerForm.name" label="Nom du Complexe (ex: Fit Five Forest)" dark filled color="positive" required />
          <q-input v-model="centerForm.address" label="Adresse (ex: Boulevard de la Deuxième Armée...)" dark filled color="positive" required />
          <q-input v-model="centerForm.city" label="Ville (ex: Forest)" dark filled color="positive" required />

          <q-select 
            v-model="centerForm.manager_id" 
            :options="filteredManagers" 
            label="Rechercher et associer un Gérant" 
            dark 
            filled 
            color="positive" 
            emit-value 
            map-options
            use-input
            clearable
            @filter="filterManagers"
            hint="Laissez vide si le gérant n'est pas encore inscrit."
          >
            <template v-slot:prepend><q-icon name="person" /></template>
            <template v-slot:selected-item="scope">
              <q-chip dark color="grey-8" class="q-ma-none">
                <q-avatar color="positive" text-color="white">{{ scope.opt.label.charAt(0).toUpperCase() }}</q-avatar>
                {{ scope.opt.label }}
              </q-chip>
            </template>
            <template v-slot:option="scope">
              <q-item v-bind="scope.itemProps">
                <q-item-section avatar>
                  <q-avatar color="secondary" text-color="white">{{ scope.opt.label.charAt(0).toUpperCase() }}</q-avatar>
                </q-item-section>
                <q-item-section>
                  <q-item-label class="text-weight-bold">{{ scope.opt.label }}</q-item-label>
                  <q-item-label caption class="text-grey-5" v-if="scope.opt.phone">
                    <q-icon name="phone" size="xs"/> {{ scope.opt.phone }}
                  </q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>

          <q-separator dark class="q-my-lg" />
          <div class="row items-center justify-between q-mb-sm">
            <div class="text-h6 text-positive">2. Génération des Terrains</div>
            <q-btn label="Ajouter un sport" icon="add" color="info" outline size="sm" @click="addCourtBatch" />
          </div>
          
          <p class="text-grey-5 text-caption q-mb-md">
            Laissez vide si vous préférez que le gérant configure ses terrains lui-même.
          </p>

          <div v-for="(batch, index) in centerForm.courtBatches" :key="index" class="row q-col-gutter-sm items-center q-mb-md bg-grey-9 q-pa-sm rounded-borders">
            <div class="col-12 col-md-3">
              <q-input v-model.number="batch.count" type="number" label="Nombre" dark filled color="positive" min="1" required />
            </div>
            <div class="col-12 col-md-4">
              <q-select 
                v-model="batch.sportType" 
                :options="filteredSports" 
                label="Sport" 
                dark 
                filled 
                color="positive" 
                use-input 
                new-value-mode="add-unique"
                @filter="filterSports"
              />
            </div>
            <div class="col-12 col-md-3">
              <q-input v-model.number="batch.pricePerHour" type="number" label="Prix/h (€)" dark filled color="positive" min="0" />
            </div>
            <div class="col-12 col-md-2 text-right">
              <q-btn v-if="centerForm.courtBatches.length > 1" icon="delete" color="negative" flat round @click="removeCourtBatch(index)" />
            </div>
          </div>

          <q-btn 
            label="Enregistrer le centre" 
            type="submit" 
            color="positive" 
            class="full-width q-mt-lg text-weight-bold" 
            rounded 
            size="lg" 
            :loading="isSubmitting"
          />
        </q-form>
      </q-card>
    </div>

  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'

const router = useRouter()
const $q = useQuasar()

const currentView = ref('home')
const isSubmitting = ref(false)

// -- TYPES --
interface UserProfile {
  id: string
  first_name: string | null
  last_name: string | null
  role: string
  phone: string | null
}

interface Center {
  id: string
  name: string
  address: string
  city: string
  manager_id: string | null
  manager?: {
    first_name: string | null
    last_name: string | null
  }
  courts?: { id: string }[] 
}

interface ManagerOption {
  label: string
  value: string
  phone: string | null
}

interface CourtBatch {
  count: number
  sportType: string
  pricePerHour: number | null
}

interface CourtInsert {
  centre_id: string
  name: string
  sport_type: string
  price_per_hour: number
}

// -- DATA --
const allProfiles = ref<UserProfile[]>([])
const centersList = ref<Center[]>([])

// Les listes pour les sports existants en BDD
const existingSports = ref<string[]>([])
const filteredSports = ref<string[]>([])

const centerForm = ref({
  name: '',
  address: '',
  city: '',
  manager_id: null as string | null,
  courtBatches: [
    { count: 1, sportType: '', pricePerHour: null } 
  ] as CourtBatch[]
})

const addCourtBatch = () => {
  centerForm.value.courtBatches.push({ count: 1, sportType: '', pricePerHour: null })
}

const removeCourtBatch = (index: number) => {
  centerForm.value.courtBatches.splice(index, 1)
}

// -- COMPUTED & RECHERCHE GÉRANTS --
const managerOptions = computed<ManagerOption[]>(() => {
  return allProfiles.value
    .filter(u => u.role === 'centre')
    .map(u => ({
      label: u.first_name && u.first_name.toLowerCase() !== 'utilisateur' 
        ? `${u.first_name} ${u.last_name || ''}`.trim() 
        : 'Gérant sans nom',
      value: u.id,
      phone: u.phone
    }))
})

const filteredManagers = ref<ManagerOption[]>([])

const filterManagers = (val: string, update: (callback: () => void) => void) => {
  update(() => {
    const needle = val.toLowerCase()
    filteredManagers.value = managerOptions.value.filter(
      v => v.label.toLowerCase().indexOf(needle) > -1
    )
  })
}

const filterSports = (val: string, update: (callback: () => void) => void) => {
  update(() => {
    if (val === '') {
      filteredSports.value = existingSports.value
    } else {
      const needle = val.toLowerCase()
      filteredSports.value = existingSports.value.filter(
        v => v.toLowerCase().indexOf(needle) > -1
      )
    }
  })
}

// -- API CALLS --
const fetchData = async () => {
  const { data: profilesData } = await supabase
    .from('profiles')
    .select('id, first_name, last_name, role, phone')
    .order('first_name', { ascending: true })
    
  if (profilesData) allProfiles.value = profilesData as UserProfile[]

  const { data: centersData } = await supabase
    .from('centres')
    .select(`
      id, name, address, city, manager_id,
      manager:profiles(first_name, last_name),
      courts(id)
    `)
    
  if (centersData) centersList.value = centersData as unknown as Center[]

  const { data: sportsData } = await supabase.from('courts').select('sport_type')
  if (sportsData) {
    const uniqueSports = new Set(sportsData.map(c => c.sport_type))
    existingSports.value = Array.from(uniqueSports).filter(s => s) as string[]
  }
}

const changeUserRole = async (userId: string, newRole: string) => {
  $q.loading.show()
  const { error } = await supabase.from('profiles').update({ role: newRole }).eq('id', userId)
  $q.loading.hide()

  if (error) {
    $q.notify({ color: 'negative', message: 'Erreur lors du changement de rôle' })
  } else {
    $q.notify({ color: 'positive', message: `Rôle mis à jour : ${newRole}` })
    await fetchData()
  }
}

// 🚨 API : CONFIRMER ET SUPPRIMER UN CENTRE 🚨
const confirmDeleteCenter = (center: Center) => {
  $q.dialog({
    title: 'Supprimer ce complexe ?',
    message: `Êtes-vous sûr de vouloir supprimer définitivement "${center.name}" ? Attention, selon les règles de votre base de données, cela pourrait être refusé s'il a déjà des réservations.`,
    cancel: {
      label: 'Annuler',
      flat: true,
      color: 'grey-7'
    },
    ok: {
      label: 'Supprimer',
      color: 'negative',
      unelevated: true
    },
    persistent: true
  }).onOk(() => {
    // Le 'void' évite l'erreur d'ESLint sur les Promesses asynchrones
    void deleteCenter(center.id)
  })
}

const deleteCenter = async (centerId: string) => {
  $q.loading.show()
  
  const { error } = await supabase
    .from('centres')
    .delete()
    .eq('id', centerId)

  $q.loading.hide()

  if (error) {
    console.error(error)
    // Code 23503 : violation de clé étrangère (ex: le centre a des terrains liés et il n'y a pas de CASCADE DELETE)
    if (error.code === '23503') {
      $q.notify({ color: 'negative', message: "Impossible : Ce centre possède encore des terrains ou réservations. Supprimez-les d'abord." })
    } else {
      $q.notify({ color: 'negative', message: "Erreur lors de la suppression du centre." })
    }
  } else {
    $q.notify({ color: 'positive', message: 'Centre supprimé avec succès !' })
    await fetchData() // Recharge la liste
  }
}

// -- LOGIQUE DE CRÉATION --
const submitCenter = async () => {
  isSubmitting.value = true
  
  const { data: newCenter, error: centerError } = await supabase
    .from('centres')
    .insert({
      name: centerForm.value.name,
      address: centerForm.value.address,
      city: centerForm.value.city,
      manager_id: centerForm.value.manager_id
    })
    .select('id')
    .single()

  if (centerError) {
    console.error(centerError)
    $q.notify({ color: 'negative', message: 'Erreur lors de la création du centre : ' + centerError.message })
    isSubmitting.value = false
    return
  }

  if (newCenter && centerForm.value.courtBatches.length > 0) {
    const courtsToInsert: CourtInsert[] = []
    
    centerForm.value.courtBatches.forEach(batch => {
      if (batch.sportType && batch.pricePerHour !== null) {
        for (let i = 1; i <= batch.count; i++) {
          courtsToInsert.push({
            centre_id: newCenter.id,
            name: `Terrain ${batch.sportType.toUpperCase()} ${i}`, 
            sport_type: batch.sportType.toLowerCase(),
            price_per_hour: batch.pricePerHour
          })
        }
      }
    })

    if (courtsToInsert.length > 0) {
      const { error: courtsError } = await supabase
        .from('courts')
        .insert(courtsToInsert)

      if (courtsError) {
        console.error(courtsError)
        $q.notify({ color: 'warning', message: 'Erreur lors de la création de certains terrains.' })
      }
    }
  }

  isSubmitting.value = false
  $q.notify({ color: 'positive', message: 'Centre généré avec succès !' })
  
  centerForm.value = { 
    name: '', address: '', city: '', manager_id: null, 
    courtBatches: [{ count: 1, sportType: '', pricePerHour: null }] 
  }
  
  await fetchData()
  currentView.value = 'centers'
}

const handleLogout = async () => {
  await supabase.auth.signOut()
  void router.push('/login')
}

onMounted(() => {
  void fetchData()
})
</script>

<style scoped>
.border-dashed {
  border: 2px dashed #555;
  border-radius: 8px;
}
</style>
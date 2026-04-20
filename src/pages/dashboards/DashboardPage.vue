<template>
  <q-page class="bg-grey-9 text-white">
    
    <div class="q-pa-lg row justify-between items-center">
      <div class="column">
        <span class="text-uppercase text-weight-light" style="font-size: 0.7rem; letter-spacing: 1px;">Bonjour</span>
        <span class="text-h5 text-weight-bolder">{{ firstName }} 👋</span>
      </div>
      <div class="row q-gutter-x-sm">
        <q-btn flat round icon="notifications" size="sm" />
        <q-btn flat round icon="logout" size="sm" @click="handleLogout" />      </div>
    </div>

    <div class="main-container bg-grey-2 text-black full-width q-pa-xl">
      <div class="column items-center">
        
        <p class="text-subtitle1 text-weight-bold q-mb-md">Voulez-vous</p>

        <div class="full-width q-gutter-y-md q-mb-xl">
          <q-btn 
            label="Créer une session" 
            color="grey-8" 
            rounded 
            unelevated
            class="full-width q-py-md text-weight-bold" 
            to="/create"
          />
          <q-btn 
            label="Rejoindre une session" 
            color="primary" 
            rounded 
            unelevated
            class="full-width q-py-md text-weight-bold" 
            to="/join"
          />
        </div>

        <p class="text-subtitle1 text-weight-bold q-mb-md">Choix du sport(s)</p>

        <div class="row q-col-gutter-md full-width">
          <div v-for="sport in sportsList" :key="sport.name" class="col-12">
            <q-card class="sport-card no-shadow">
              <q-img :src="sport.image" :ratio="16/9">
                <div class="absolute-bottom bg-transparent">
                  <div class="text-primary text-weight-bolder text-h6">{{ sport.name }}</div>
                </div>
              </q-img>
            </q-card>
          </div>
        </div>

      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { supabase } from 'src/boot/supabase' // Import de la connexion Supabase
import { useRouter } from 'vue-router' // Pour router.push
import { useQuasar } from 'quasar'     // 1. On importe useQuasar

const $q = useQuasar()               // 2. On initialise $q
const router = useRouter()

// État réactif pour le prénom
const firstName = ref('Joueur')

// Liste des sports affichés sur le dashboard
const sportsList = [
  { 
    name: 'FIVE', 
    image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=800' 
  },
  { 
    name: 'PADEL', 
    image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800' 
  }
];

// Récupération des données utilisateur au chargement de la page
onMounted(async () => {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    
    if (user) {
      const { data, error } = await supabase
        .from('profiles')
        .select('first_name')
        .eq('id', user.id)
        .single()
      
      if (data && !error) {
        firstName.value = data.first_name
      }
    }
  } catch (err) {
    console.error('Erreur lors de la récupération du profil:', err)
  }
})
const handleLogout = async () => {
  $q.loading.show({ message: 'Déconnexion en cours...' })
  
  try {
    const { error } = await supabase.auth.signOut()
    if (error) throw error

    $q.notify({ 
      color: 'positive', 
      icon: 'done',
      message: 'Vous avez été déconnecté' 
    })

    await router.push('/')
    
  } catch { 
    // En enlevant (_error: unknown), on supprime la création de la variable.
    // TypeScript et ESLint ne peuvent plus se plaindre qu'elle est inutilisée !
    $q.notify({ 
      color: 'negative', 
      message: 'Erreur lors de la déconnexion' 
    })
  } finally {
    $q.loading.hide()
  }
}
</script>
<style lang="scss" scoped>
.main-container {
  /* Design du panneau arrondi vers le haut */
  min-height: 80vh;
  border-top-left-radius: 45px;
  border-top-right-radius: 45px;
  margin-top: 10px;
  box-shadow: 0 -5px 15px rgba(0,0,0,0.05);
}

.sport-card {
  /* Design des cartes avec bords arrondis */
  border-radius: 20px;
  overflow: hidden;
  border: 1px solid rgba(0,0,0,0.05);
  transition: transform 0.2s;
  
  &:active {
    transform: scale(0.98);
  }
}
</style>
<template>
  <q-page class="bg-white q-pa-md column">
    
    <div class="row items-center justify-center q-mb-lg">
      <div class="text-h6 text-weight-bold">Mon Compte</div>
    </div>

    <div class="row items-center q-mb-md">
      <div class="col">
        <div class="text-h5 text-weight-bold">{{ profile.first_name || 'Chargement...' }} {{ profile.last_name }}</div>
        <div class="text-grey-6 text-caption ellipsis-2-lines q-mb-sm">
          {{ profile.description || 'Aucune description' }}
        </div>
        
        <div class="row q-gutter-x-md">
          <div class="cursor-pointer hover-effect" @click="openList('following')">
            <span class="text-weight-bold">{{ followingCount }}</span>
            <span class="text-grey-7 q-ml-xs">abonnements</span>
          </div>
          <div class="cursor-pointer hover-effect" @click="openList('followers')">
            <span class="text-weight-bold">{{ followersCount }}</span>
            <span class="text-grey-7 q-ml-xs">abonnés</span>
          </div>
        </div>
      </div>

      <q-avatar size="70px" class="q-ml-md shadow-1">
        <img :src="avatarUrl" style="object-fit: cover;">
      </q-avatar>
    </div>

    <div class="column q-gutter-y-sm q-mb-xl">
      <q-btn 
        to="/search-friends"
        rounded 
        unelevated 
        color="green-7" 
        icon="person_search"
        label="Trouver des amis" 
        class="full-width text-weight-bold" 
        no-caps
      />

      <div class="row q-gutter-x-md">
        <q-btn rounded outline color="green-7" label="Partager" class="col" @click="shareApp" no-caps />
        <q-btn rounded outline color="green-7" label="Préférences" class="col" no-caps />
      </div>
    </div>

    <div class="q-gutter-y-md col-grow">
      <div>
        <div class="text-weight-bold q-mb-sm q-ml-xs">Votre compte</div>
        <q-list class="bg-grey-2 rounded-borders q-py-sm">
          <q-item clickable v-ripple to="/profile/edit">
            <q-item-section>
              <q-item-label class="text-weight-bold">Modifier le profil</q-item-label>
              <q-item-label caption>Nom, mail, numéro, photo...</q-item-label>
            </q-item-section>
            <q-item-section side><q-icon name="chevron_right" /></q-item-section>
          </q-item>
          <q-separator inset spaced />
          <q-item clickable v-ripple to="/my-matches">
            <q-item-section>
              <q-item-label class="text-weight-bold">Votre activité</q-item-label>
              <q-item-label caption>Agenda, historique...</q-item-label>
            </q-item-section>
            <q-item-section side><q-icon name="chevron_right" /></q-item-section>
          </q-item>
        </q-list>
      </div>

      <div>
        <div class="text-weight-bold q-mb-sm q-ml-xs">Assistance</div>
        <q-list class="bg-grey-2 rounded-borders q-py-sm">
          <q-item clickable v-ripple>
            <q-item-section class="text-weight-bold">Aide</q-item-section>
            <q-item-section side><q-icon name="chevron_right" /></q-item-section>
          </q-item>
        </q-list>
      </div>
    </div>

    <div class="q-mt-xl text-center q-pb-md">
      

      <q-btn 
        flat 
        rounded 
        color="red" 
        icon-right="power_settings_new" 
        label="Fermer la session" 
        no-caps
        class="text-weight-bold"
        @click="logout"
      />
    </div>

    <q-dialog v-model="showListDialog" position="bottom">
      <q-card style="width: 100%; max-width: 500px; border-radius: 20px 20px 0 0; min-height: 50vh;">
        <q-card-section class="row items-center justify-between q-pb-none">
          <div class="text-h6 text-weight-bold">
            {{ listType === 'followers' ? 'Mes abonnés' : 'Mes abonnements' }}
          </div>
          <q-btn icon="close" flat round dense v-close-popup />
        </q-card-section>

        <q-card-section class="q-pt-md">
          <div v-if="loadingList" class="text-center q-pa-md">
            <q-spinner color="green-7" size="2em" />
          </div>

          <div v-else-if="userList.length === 0" class="text-center text-grey-6 q-pa-md">
            Personne pour le moment.
          </div>

          <q-list v-else separator>
            <q-item v-for="user in userList" :key="user.id" class="q-py-md">
              <q-item-section avatar>
                <q-avatar>
                  <img :src="user.avatar_url || `https://ui-avatars.com/api/?name=${user.first_name}+${user.last_name}&background=e0e0e0&color=333`">
                </q-avatar>
              </q-item-section>

              <q-item-section>
                <q-item-label class="text-weight-bold">{{ user.first_name }} {{ user.last_name }}</q-item-label>
                <q-item-label caption v-if="listType === 'following'" class="text-green-7">Abonné</q-item-label>
              </q-item-section>

              <q-item-section side>
                <div class="row q-gutter-xs items-center">
                  
                  <q-btn 
                    flat 
                    round 
                    dense 
                    color="blue-7" 
                    icon="chat_bubble" 
                    size="sm"
                    :to="'/chat/' + user.id"
                  >
                  </q-btn>

                  <q-btn 
                    flat 
                    round 
                    dense 
                    color="grey-6" 
                    icon="person_remove" 
                    size="sm"
                    @click="removeRelation(user.id)"
                  >
                  </q-btn>
                </div>
              </q-item-section>

            </q-item>
          </q-list>
        </q-card-section>
      </q-card>
    </q-dialog>

  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'

interface Profile {
  id: string; 
  first_name?: string;
  last_name?: string;
  description?: string;
  avatar_url?: string;
}

const $q = useQuasar()
const router = useRouter()
const profile = ref<Profile>({} as Profile) 
const followersCount = ref(0)
const followingCount = ref(0)
const myUserId = ref('')

// Variables pour la popup
const showListDialog = ref(false)
const listType = ref<'followers' | 'following'>('followers')
const userList = ref<Profile[]>([])
const loadingList = ref(false)

const avatarUrl = computed(() => {
  if (profile.value.avatar_url) return profile.value.avatar_url
  const name = `${profile.value.first_name || ''}+${profile.value.last_name || ''}`
  return `https://ui-avatars.com/api/?name=${name}&background=e0e0e0&color=333`
})

const logout = async () => {
  await supabase.auth.signOut()
  await router.push('/')
}

const fetchCounts = async (userId: string) => {
  const { count: followers } = await supabase.from('followers').select('*', { count: 'exact', head: true }).eq('following_id', userId)
  const { count: following } = await supabase.from('followers').select('*', { count: 'exact', head: true }).eq('follower_id', userId)
  followersCount.value = followers || 0
  followingCount.value = following || 0
}

const openList = async (type: 'followers' | 'following') => {
  listType.value = type
  showListDialog.value = true
  loadingList.value = true
  userList.value = []

  const columnToFilter = type === 'followers' ? 'following_id' : 'follower_id'
  const columnToSelect = type === 'followers' ? 'follower_id' : 'following_id'

  const { data: relations } = await supabase
    .from('followers')
    .select(columnToSelect)
    .eq(columnToFilter, myUserId.value)

  if (relations && relations.length > 0) {
    const ids = relations.map((r: Record<string, string>) => r[columnToSelect])
    const { data: profiles } = await supabase.from('profiles').select('id, first_name, last_name, avatar_url').in('id', ids)
    if (profiles) userList.value = profiles as Profile[]
  }
  loadingList.value = false
}

// 1. Logique pure de suppression (Asynchrone)
const executeDeletion = async (targetId: string) => {
  let error = null
  
  if (listType.value === 'following') {
    // Cas 1 : Je veux arrêter de suivre quelqu'un
    const res = await supabase.from('followers').delete()
      .eq('follower_id', myUserId.value)
      .eq('following_id', targetId)
    error = res.error
  } else {
    // Cas 2 : Je veux retirer un abonné
    const res = await supabase.from('followers').delete()
      .eq('follower_id', targetId)
      .eq('following_id', myUserId.value)
    error = res.error
  }

  if (!error) {
    // Mise à jour visuelle immédiate
    userList.value = userList.value.filter(u => u.id !== targetId)
    
    // Mise à jour des compteurs
    if (listType.value === 'following') followingCount.value--
    else followersCount.value--
    
    $q.notify({ message: 'Action effectuée', color: 'green-7', timeout: 1000 })
  } else {
    $q.notify({ message: 'Erreur lors de la suppression', color: 'red' })
  }
}

// 2. Gestionnaire d'événement du bouton (Synchrone)
const removeRelation = (targetId: string) => {
  $q.dialog({
    title: listType.value === 'following' ? 'Se désabonner ?' : 'Retirer cet abonné ?',
    message: 'Êtes-vous sûr de vouloir faire cela ?',
    cancel: { label: 'Annuler', color: 'black', flat: true },
    ok: { label: 'Confirmer', color: 'red', flat: true },
    persistent: true
  }).onOk(() => {
    void executeDeletion(targetId)
  })
}

onMounted(async () => {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    myUserId.value = user.id
    const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    if (data) profile.value = data as Profile
    await fetchCounts(user.id)
  }
})



// 🚨 FONCTION POUR PARTAGER L'APPLICATION 🚨
const shareApp = async () => {
  // Les infos que tu veux partager
  const shareData = {
    title: 'Rejoignez-moi sur NewWaySport !',
    text: 'Viens jouer avec moi sur NewWaySport, la meilleure app pour organiser nos matchs de Five et de Padel ! ⚽🎾',
    url: window.location.origin // Récupère automatiquement l'URL de ton site (ex: https://ton-app.com)
  }

  try {
    // 1. On essaie d'ouvrir le menu de partage natif (Surtout sur Mobile)
    if (navigator.share) {
      await navigator.share(shareData)
    } 
    // 2. PLAN B (Sur PC) : On copie le lien dans le presse-papier
    else {
      await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`)
      $q.notify({ 
        color: 'positive', 
        icon: 'content_copy', 
        message: 'Lien copié dans le presse-papier !',
        position: 'top'
      })
    }
  } catch (err) {
    // Si l'utilisateur annule le partage sur son téléphone, ça déclenche une erreur qu'on peut ignorer en silence
    console.log('Partage annulé ou erreur :', err)
  }
}
</script>

<style scoped>
.rounded-borders { border-radius: 16px; }
.hover-effect:active { opacity: 0.6; transition: opacity 0.2s; }
.text-caption { font-size: 0.85rem; line-height: 1.2rem; }
</style>
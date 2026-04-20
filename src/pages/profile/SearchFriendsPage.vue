<template>
  <q-page class="bg-grey-2 q-pa-md">
    <div class="row items-center q-mb-md">
      <q-btn icon="arrow_back" flat round dense @click="$router.back()" />
      <div class="text-h6 text-weight-bold q-ml-sm">Trouver des amis</div>
    </div>

    <q-input
      v-model="searchQuery"
      filled
      bg-color="white"
      placeholder="Rechercher un nom ou prénom..."
      rounded
      dense
      @update:model-value="searchUsers"
      class="q-mb-md"
    >
      <template v-slot:append>
        <q-icon name="search" />
      </template>
    </q-input>

    <q-list class="bg-white rounded-borders shadow-1 overflow-hidden">
      <div v-if="loading" class="text-center q-pa-md">
        <q-spinner-dots color="green-7" size="2em" />
      </div>

      <div v-else-if="users.length === 0 && searchQuery.length >= 3" class="text-center q-pa-md text-grey-7">
        Aucun utilisateur trouvé.
      </div>

      <div v-else-if="searchQuery.length < 3" class="text-center q-pa-md text-grey-5">
        Tapez au moins 3 lettres pour rechercher.
      </div>

      <q-item v-for="user in users" :key="user.id" class="q-py-md">
        <q-item-section avatar>
          <q-avatar size="50px">
            <img :src="getAvatar(user)">
          </q-avatar>
        </q-item-section>

        <q-item-section>
          <q-item-label class="text-weight-bold">{{ user.first_name }} {{ user.last_name }}</q-item-label>
          <q-item-label caption class="ellipsis">{{ user.description || 'Joueur de sport' }}</q-item-label>
        </q-item-section>

        <q-item-section side>
          <q-btn
            :label="isFollowing(user.id) ? 'Suivi' : 'Suivre'"
            :color="isFollowing(user.id) ? 'grey-4' : 'green-7'"
            :text-color="isFollowing(user.id) ? 'grey-8' : 'white'"
            rounded
            unelevated
            no-caps
            dense
            class="q-px-md"
            @click="toggleFollow(user.id)"
          />
        </q-item-section>
      </q-item>
    </q-list>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'

interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  avatar_url?: string;
  description?: string;
}

const $q = useQuasar()
const searchQuery = ref('')
const users = ref<UserProfile[]>([])
const loading = ref(false)
const followingIds = ref<string[]>([])
const myId = ref('')

// Génère l'avatar ou un placeholder UI Avatars
const getAvatar = (user: UserProfile) => {
  return user.avatar_url || `https://ui-avatars.com/api/?name=${user.first_name}+${user.last_name}&background=e0e0e0&color=333`
}

// Vérifie si l'ID est dans ma liste d'abonnements
const isFollowing = (id: string) => followingIds.value.includes(id)

// Recherche des utilisateurs par prénom (ilike pour ignorer la casse)
const searchUsers = async () => {
  if (searchQuery.value.length < 3) {
    users.value = []
    return
  }

  loading.value = true
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .ilike('first_name', `%${searchQuery.value}%`)
    .neq('id', myId.value) // Exclure mon propre profil
    .limit(15)

  if (!error && data) {
    users.value = data as UserProfile[]
  }
  loading.value = false
}

// Gérer l'abonnement / désabonnement
const toggleFollow = async (targetId: string) => {
  if (isFollowing(targetId)) {
    // UNFOLLOW
    const { error } = await supabase
      .from('followers')
      .delete()
      .eq('follower_id', myId.value)
      .eq('following_id', targetId)
    
    if (!error) {
      followingIds.value = followingIds.value.filter(id => id !== targetId)
      $q.notify({
        message: 'Abonnement retiré',
        color: 'grey-8',
        position: 'bottom',
        timeout: 1000
      })
    }
  } else {
    // FOLLOW
    const { error } = await supabase
      .from('followers')
      .insert({ 
        follower_id: myId.value, 
        following_id: targetId 
      })
    
    if (!error) {
      followingIds.value.push(targetId)
      $q.notify({
        message: 'Abonnement réussi !',
        color: 'green-7',
        icon: 'check',
        position: 'bottom',
        timeout: 1000
      })
    } else {
      $q.notify({
        message: 'Erreur lors de l\'abonnement',
        color: 'red',
        position: 'bottom'
      })
    }
  }
}

onMounted(async () => {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    myId.value = user.id
    // Récupérer mes abonnements actuels pour savoir quels boutons afficher en "Suivi"
    const { data } = await supabase
      .from('followers')
      .select('following_id')
      .eq('follower_id', user.id)
    
    if (data) {
      followingIds.value = data.map(f => f.following_id)
    }
  }
})
</script>

<style scoped>
.rounded-borders {
  border-radius: 16px;
}
</style>
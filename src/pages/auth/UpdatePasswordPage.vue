<template>
  <q-page class="bg-black text-white q-pa-lg">
    <div class="column q-gutter-y-md">
      <div class="row items-center q-mb-xl">
        <h2 class="text-h5 text-weight-bold q-my-none">Nouveau mot de passe</h2>
      </div>

      <p class="text-grey-4">
        Veuillez entrer votre nouveau mot de passe ci-dessous. Il doit contenir au moins 6 caractères.
      </p>

      <q-input 
        v-model="newPassword" 
        label="Nouveau mot de passe" 
        type="password" 
        dark 
        filled 
        color="primary" 
      />
      
      <q-input 
        v-model="confirmPassword" 
        label="Confirmer le mot de passe" 
        type="password" 
        dark 
        filled 
        color="primary" 
        :error="showError"
        error-message="Les mots de passe ne correspondent pas"
      />

      <q-btn 
        label="Enregistrer le mot de passe" 
        color="primary" 
        class="full-width q-mt-lg text-weight-bold" 
        rounded 
        size="lg" 
        @click="updatePassword"
        :loading="loading"
      />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'

const $q = useQuasar()
const router = useRouter()

const newPassword = ref('')
const confirmPassword = ref('')
const loading = ref(false)

// 🚨 LA MAGIE EST ICI : On capture le code dès l'ouverture de la page !
onMounted(async () => {
  const fullUrl = window.location.href;
  
  // Si l'URL contient le code secret de Supabase...
  if (fullUrl.includes('access_token')) {
    // On découpe l'URL pour récupérer juste les codes
    const hashString = fullUrl.substring(fullUrl.indexOf('access_token'));
    const params = new URLSearchParams(hashString);
    
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');

    if (accessToken && refreshToken) {
      // 💥 ON FORCE LA CONNEXION DE SUPABASE 💥
      await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken
      });
      console.log("✅ Session Supabase sauvée et activée !");
      
      // Optionnel : on nettoie l'URL pour que ça fasse plus propre
      window.history.replaceState({}, document.title, window.location.pathname + '#/update-password');
    }
  }
})

const showError = computed(() => {
  return confirmPassword.value.length > 0 && newPassword.value !== confirmPassword.value
})

const updatePassword = async () => {
  if (newPassword.value.length < 6) {
    $q.notify({ color: 'warning', message: 'Le mot de passe doit faire au moins 6 caractères.' })
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    $q.notify({ color: 'negative', message: 'Les mots de passe ne correspondent pas.' })
    return
  }

  loading.value = true

  try {
    // Cette fois, Supabase trouvera bien la session qu'on a forcée juste au-dessus !
    const { error } = await supabase.auth.updateUser({
      password: newPassword.value
    })

    if (error) throw error

    $q.notify({ 
      color: 'positive', 
      message: 'Votre mot de passe a été mis à jour avec succès !',
      icon: 'check'
    })

    await router.push('/dashboard')

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Une erreur est survenue'
    $q.notify({ color: 'negative', message })
  } finally {
    loading.value = false
  }
}
</script>
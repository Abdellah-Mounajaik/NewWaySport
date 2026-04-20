<template>
  <q-page class="bg-black text-white q-pa-lg">
    <div class="column q-gutter-y-md">
      <div class="row items-center q-mb-xl">
        <q-btn icon="arrow_back" flat round dense color="white" to="/" />
        <h2 class="text-h5 text-weight-bold q-ml-md q-my-none">Connexion</h2>
      </div>

      <p class="text-grey-4">Bon retour parmi nous !</p>

      <q-input v-model="email" label="E-mail" type="email" dark filled color="primary" />
      
      <div>
        <q-input v-model="password" label="Mot de passe" type="password" dark filled color="primary" />
        <div class="row justify-end q-mt-sm">
          <div class="text-primary text-caption cursor-pointer" @click="openResetDialog">
            Mot de passe oublié ?
          </div>
        </div>
      </div>

      <q-btn 
        label="Se connecter" 
        color="primary" 
        class="full-width q-mt-md text-weight-bold" 
        rounded 
        size="lg" 
        @click="handleLogin"
      />
    </div>

    <q-dialog v-model="showResetDialog">
      <q-card class="bg-grey-10 text-white" style="min-width: 350px; border-radius: 16px;">
        <q-card-section>
          <div class="text-h6 text-weight-bold">Mot de passe oublié</div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <p class="text-grey-4 text-caption">
            Entrez votre adresse e-mail. Nous vous enverrons un lien pour créer un nouveau mot de passe.
          </p>
          <q-input 
            v-model="resetEmail" 
            label="Votre E-mail" 
            type="email" 
            dark 
            filled 
            color="primary" 
            autofocus 
          />
        </q-card-section>

        <q-card-actions align="right" class="text-primary q-pb-md q-pr-md">
          <q-btn flat label="Annuler" color="grey-5" v-close-popup no-caps />
          <q-btn flat label="Envoyer le lien" color="primary" @click="handleResetPassword" :loading="isResetting" no-caps />
        </q-card-actions>
      </q-card>
    </q-dialog>

  </q-page>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'

const $q = useQuasar()
const router = useRouter()

const email = ref('')
const password = ref('')

// --- VARIABLES POUR LA RÉINITIALISATION ---
const showResetDialog = ref(false)
const resetEmail = ref('')
const isResetting = ref(false)

const handleLogin = async () => {
  $q.loading.show({ message: 'Vérification...' })
  
  try {
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: email.value,
      password: password.value,
    })

    if (authError) throw authError

    if (authData.user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', authData.user.id)
        .single()

      $q.notify({ color: 'positive', message: 'Bienvenue !' })

      if (profile && profile.role === 'centre') {
        await router.push('/center')
      } else {
        await router.push('/dashboard')
      }
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Identifiants incorrects'
    $q.notify({ color: 'negative', message })
  } finally {
    $q.loading.hide()
  }
}

// --- FONCTIONS POUR LA RÉINITIALISATION ---

const openResetDialog = () => {
  resetEmail.value = email.value 
  showResetDialog.value = true
}

const handleResetPassword = async () => {
  const finalEmail = resetEmail.value.trim()
  
  console.log("Tentative d'envoi à :", `[${finalEmail}]`)

  if (!finalEmail) {
    $q.notify({ color: 'warning', message: 'Veuillez entrer une adresse e-mail.' })
    return
  }

  isResetting.value = true
  try {
    // 2. L'APPEL À SUPABASE (Redirection propre à l'origine du site)
    const { error } = await supabase.auth.resetPasswordForEmail(finalEmail, {
redirectTo: window.location.origin + '/#/update-password',    })

    if (error) throw error

    $q.notify({ 
      color: 'positive', 
      message: 'Un e-mail de réinitialisation vous a été envoyé.',
      timeout: 3000
    })
    
    showResetDialog.value = false
  } catch (error: unknown) {
    console.error("Erreur détaillée Supabase :", error) 
    const message = error instanceof Error ? error.message : 'Une erreur est survenue' 
    $q.notify({ color: 'negative', message })
  } finally {
    isResetting.value = false
  }
}
</script>
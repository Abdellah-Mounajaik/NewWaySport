<template>
  <q-page class="bg-black text-white flex flex-center q-pa-lg">
    <div class="column items-center full-width">
      
      <div class="text-center q-mb-xl">
        <p class="text-caption text-grey-4 q-mb-xs">Bienvenue sur votre plateforme favorite de sport en communauté !</p>
        <h1 class="text-h3 text-weight-bolder q-mt-none">New Way Sport</h1>
        <p class="text-subtitle2">Bienvenue dans la communauté de sportifs indoor qui grandit le plus vite</p>
      </div>

      <div class="full-width q-gutter-y-md">
        <q-btn 
          color="primary" 
          label="S'inscrire" 
          rounded 
          unelevated 
          class="full-width text-weight-bold"
          to="/register" 
        />
        <q-btn 
          outline 
          color="primary" 
          label="Ouvrir la session" 
          rounded 
          class="full-width text-weight-bold"
          to="/login"
        />
      </div>

      <div class="column items-center q-mt-xl">
        <p class="text-caption text-grey q-mb-sm">S'inscrire avec :</p>
        <q-btn round flat class="bg-transparent" @click="handleGoogleLogin">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="28px" height="28px">
            <path fill="#ffffff" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"/>
          </svg>
        </q-btn>
      </div>

      <p class="text-caption text-grey text-center q-mt-xl">
        En vous inscrivant vous acceptez nos conditions d'utilisation et notre politique de confidentialité
      </p>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'

const $q = useQuasar()

// Fonction pour lancer la connexion avec Google
const handleGoogleLogin = async () => {
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        // 🚨 MODIFICATION ICI : On renvoie à la racine, sans le /dashboard
        redirectTo: window.location.origin 
      }
    })
    
    if (error) throw error
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erreur de connexion avec Google'
    $q.notify({ color: 'negative', message })
  }
}
</script>
<template>
  <router-view />
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useRouter } from 'vue-router'

const router = useRouter()

onMounted(async () => {
  // 1. DÉTECTEUR GLOBAL DE TOKEN (Google, Réinitialisation, etc.)
  const fullUrl = window.location.href;
  if (fullUrl.includes('access_token')) {
    const hashString = fullUrl.substring(fullUrl.indexOf('access_token'));
    const params = new URLSearchParams(hashString);
    
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');

    if (accessToken && refreshToken) {
      // On connecte l'utilisateur de force avec le code Google
      await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken
      });
      console.log('✅ Connexion OAuth / Magic Link réussie !');
      
      // On nettoie l'URL
      window.history.replaceState({}, document.title, window.location.pathname);
      
      // On l'envoie sur le dashboard
      void router.push('/dashboard');
    }
  }

  // 2. L'écouteur classique (qu'on avait déjà)
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      console.log('✅ Mode récupération détecté, redirection !')
      void router.push('/update-password')
    }
  })
})
</script>
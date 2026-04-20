<template>
  <q-layout view="lHh Lpr lFf">
    <q-header elevated class="bg-white text-black">
      <q-toolbar>
        <q-toolbar-title class="text-weight-bold text-green-7">
          NewWaySport
        </q-toolbar-title>
        <q-btn flat round dense icon="notifications" />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>

    <q-footer bordered class="bg-white text-primary" style="z-index: 2000;">
      <q-tabs 
        no-caps 
        active-color="green-7" 
        indicator-color="transparent" 
        class="text-grey-8" 
        dense
        align="justify"
      >
        <template v-if="userRole !== 'centre' && userRole !== 'admin'">
          <q-route-tab icon="home" label="Accueil" to="/dashboard" exact />
          <q-route-tab icon="sports_soccer" label="Matchs" to="/join" exact />
          <q-route-tab icon="event" label="Agenda" to="/my-matches" exact />
        </template>

        <q-route-tab v-if="userRole === 'centre'" icon="calendar_month" label="Planning" to="/center" exact />

        <q-route-tab v-if="userRole === 'admin'" icon="admin_panel_settings" label="Admin" to="/admin" exact />

        <q-route-tab icon="chat" label="Messages" to="/inbox" exact>
          <q-badge v-if="unreadCount > 0" color="red" floating rounded>
            {{ unreadCount }}
          </q-badge>
        </q-route-tab>
        
        <q-route-tab icon="person" label="Profil" to="/profile" exact />
        
      </q-tabs>
    </q-footer>
  </q-layout>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { supabase } from 'src/boot/supabase'
import type { RealtimeChannel } from '@supabase/supabase-js'

const route = useRoute()
const unreadCount = ref(0)
const userRole = ref('joueur') 
let channel: RealtimeChannel | null = null

// --- RÉCUPÉRER LE RÔLE ---
const fetchUserRole = async () => {
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()
    
    if (profile && profile.role) {
      userRole.value = profile.role
    }
  } else {
    userRole.value = 'joueur' // Sécurité si déconnecté
  }
}

// --- FONCTION DE COMPTAGE ---
const fetchUnreadCount = async () => {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    unreadCount.value = 0
    return
  }

  // 1. Privés non lus
  const { count: privateCount } = await supabase
    .from('direct_messages')
    .select('*', { count: 'exact', head: true })
    .eq('receiver_id', user.id)
    .eq('is_read', false)
    .is('group_id', null)

  // 2. Groupes non lus
  let groupCountTotal = 0
  const { data: groups } = await supabase
    .from('group_members')
    .select('group_id, last_read_at')
    .eq('user_id', user.id)

  if (groups) {
    for (const g of groups) {
      const lastRead = g.last_read_at || '2000-01-01T00:00:00Z'
      
      const { count } = await supabase
        .from('direct_messages')
        .select('*', { count: 'exact', head: true })
        .eq('group_id', g.group_id)
        .gt('created_at', lastRead)
        .neq('sender_id', user.id) 
      
      if (count) groupCountTotal += count
    }
  }

  unreadCount.value = (privateCount || 0) + groupCountTotal
}

watch(() => route.path, () => {
  setTimeout(() => void fetchUnreadCount(), 500)
})

onMounted(async () => {
  await fetchUserRole() // On récupère le rôle dès le chargement !
  await fetchUnreadCount()

  // 🚨 ASTUCE : Écouter la connexion/déconnexion pour changer le menu direct !
  supabase.auth.onAuthStateChange((event, session) => {
    if (session) {
      void fetchUserRole()
      void fetchUnreadCount()
    } else {
      userRole.value = 'joueur'
      unreadCount.value = 0
    }
  })

  // WebSockets pour les messages
  channel = supabase.channel('global-badge-counter')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'direct_messages' },
      () => { 
        void fetchUnreadCount()
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'group_members' },
      () => { 
        void fetchUnreadCount()
      }
    )
    .subscribe()
})

onUnmounted(() => {
  if (channel) void supabase.removeChannel(channel)
})
</script>

<style scoped>
.q-footer {
  z-index: 2000;
  box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.05); /* Petite ombre légère pour le design */
}
</style>
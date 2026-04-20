<template>
  <q-page class="bg-black text-white q-pa-lg">
    <div class="column q-gutter-y-md">
      <div class="row items-center q-mb-md">
        <q-btn icon="arrow_back" flat round dense color="white" to="/" />
        <h2 class="text-h5 text-weight-bold q-ml-md q-my-none">Inscrivez-vous</h2>
      </div>

      <q-input v-model="form.firstName" label="Prénom" dark filled color="primary" />
      <q-input v-model="form.lastName" label="Nom" dark filled color="primary" />
      <q-input v-model="form.email" label="E-mail" type="email" dark filled color="primary" />
      <q-input v-model="form.password" label="Mot de passe" type="password" dark filled color="primary" />
      <q-input v-model="form.phone" label="Téléphone" mask="## ## ## ## ##" dark filled color="primary" />
      
      <q-input v-model="form.birthDate" label="Date de naissance" dark filled color="primary" mask="##/##/####">
        <template v-slot:append>
          <q-icon name="event" class="cursor-pointer">
            <q-popup-proxy cover transition-show="scale" transition-hide="scale">
              <q-date v-model="form.birthDate" dark color="primary" mask="DD/MM/YYYY">
                <div class="row items-center justify-end">
                  <q-btn v-close-popup label="OK" color="primary" flat />
                </div>
              </q-date>
            </q-popup-proxy>
          </q-icon>
        </template>
      </q-input>

      <div class="q-gutter-sm">
        <q-radio v-model="form.gender" val="homme" label="Homme" dark color="primary" />
        <q-radio v-model="form.gender" val="femme" label="Femme" dark color="primary" />
      </div>

      <q-btn label="Continuer" color="primary" class="full-width q-mt-lg text-weight-bold" rounded size="lg" @click="handleRegister" />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'

const $q = useQuasar()
const router = useRouter()

const form = ref({
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  phone: '',
  birthDate: '', 
  gender: 'homme'
})

const handleRegister = async () => {
  if (!form.value.email || !form.value.password) {
    $q.notify({ color: 'warning', message: 'Email et mot de passe requis' })
    return
  }

  $q.loading.show({ message: 'Création du compte...' })

  try {
    const [day, month, year] = form.value.birthDate.split('/')
    const dateForSupabase = `${year}-${month}-${day}`

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: form.value.email.trim(),
      password: form.value.password,
    })

    if (authError) throw authError

    if (authData.user) {
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({
          id: authData.user.id,
          first_name: form.value.firstName,
          last_name: form.value.lastName,
          phone: form.value.phone,
          birth_date: dateForSupabase,
          gender: form.value.gender,
          role: 'joueur', 
          avatar_url: '',
          skill_level: 'débutant',
          description: '',
          updated_at: new Date().toISOString()
        })

      if (profileError) {
        alert("ERREUR PROFIL: " + profileError.message)
        throw profileError
      }

      $q.notify({ color: 'positive', message: 'Compte créé avec succès !' })
      void router.push('/dashboard') 
    }
  } catch (error: unknown) {
    let msg = 'Une erreur est survenue'
    
    // CORRECTION ESLINT : On évite le type "any"
    if (error instanceof Error) {
      msg = error.message
    } else if (typeof error === 'object' && error !== null && 'message' in error) {
      // On transtype vers un objet qui possède une clé string "message"
      msg = String((error as Record<string, unknown>).message)
    }
    
    $q.notify({ color: 'negative', message: msg })
  } finally {
    $q.loading.hide()
  }
}
</script>
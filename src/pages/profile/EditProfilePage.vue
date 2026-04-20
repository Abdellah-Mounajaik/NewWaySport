<template>
  <q-page class="bg-white q-pa-md">
    
    <div class="row items-center q-mb-md">
      <q-btn icon="arrow_back" flat round dense @click="$router.back()" />
      <div class="text-h6 text-weight-bold q-ml-sm">Modifier le profil</div>
    </div>

    <div class="column items-center q-mb-lg">
      <q-avatar size="100px" class="q-mb-sm shadow-2">
        <img :src="previewAvatar" style="object-fit: cover;">
        <q-file 
          v-model="newAvatarFile" 
          borderless 
          class="absolute-full opacity-0 cursor-pointer" 
          @update:model-value="handleFileChange"
          accept="image/*"
        />
      </q-avatar>

      <div class="row items-center q-gutter-x-md">
        <div class="text-green-7 text-weight-bold cursor-pointer relative-position">
          Changer de photo
          <q-file 
            v-model="newAvatarFile" 
            class="absolute-full opacity-0" 
            @update:model-value="handleFileChange" 
            accept="image/*"
          />
        </div>

        <q-btn 
          v-if="form.avatar_url || previewImage"
          icon="delete" 
          color="red" 
          flat 
          round 
          dense 
          size="sm"
          @click="removeAvatar"
        >
          <q-tooltip>Supprimer la photo</q-tooltip>
        </q-btn>
      </div>
    </div>

    <q-form @submit="saveProfile" class="q-gutter-y-md">
      
      <div>
        <div class="text-weight-bold q-mb-xs">Informations personnelles</div>
        
        <q-input v-model="form.first_name" label="Prénom" filled dense class="q-mb-sm" bg-color="grey-2" borderless rounded />
        <q-input v-model="form.last_name" label="Nom" filled dense class="q-mb-sm" bg-color="grey-2" borderless rounded />
        <q-input v-model="form.email" label="E-mail" readonly filled dense class="q-mb-sm" bg-color="grey-2" borderless rounded />

        <div class="row q-col-gutter-sm">
          <div class="col-3">
             <q-select v-model="phoneCode" :options="['+32']" filled dense bg-color="grey-2" borderless rounded behavior="menu"/>
          </div>
          <div class="col-9">
             <q-input v-model="form.phone" label="Téléphone" filled dense bg-color="grey-2" borderless rounded type="tel"/>
          </div>
        </div>
      </div>

      <q-select 
        v-model="form.gender" 
        :options="['Homme', 'Femme']" 
        label="Sexe" 
        filled dense bg-color="grey-2" borderless rounded behavior="menu"
      />

      <q-input 
        v-model="form.birth_date" 
        label="Date de naissance" 
        filled 
        dense 
        bg-color="grey-2" 
        borderless 
        rounded 
        mask="##/##/####"
      >
        <template v-slot:append>
          <q-icon name="event" class="cursor-pointer">
            <q-popup-proxy cover transition-show="scale" transition-hide="scale">
              <q-date v-model="form.birth_date" mask="DD/MM/YYYY">
                <div class="row items-center justify-end">
                  <q-btn v-close-popup label="Fermer" color="primary" flat />
                </div>
              </q-date>
            </q-popup-proxy>
          </q-icon>
        </template>
      </q-input>

      <q-input 
        v-model="form.description" 
        type="textarea" 
        label="Bio / Description" 
        filled 
        bg-color="grey-2" 
        borderless 
        rounded
        autogrow
      />

      <div class="q-mt-lg q-mb-xl">
        <q-btn 
          type="submit" 
          label="Enregistrer" 
          color="green-8" 
          text-color="white" 
          class="full-width text-weight-bold q-py-sm shadow-1" 
          rounded 
          unelevated 
          size="lg"
          :loading="loading"
        >
          <template v-slot:loading>
            <q-spinner-facebook color="white" />
          </template>
        </q-btn>
      </div>

    </q-form>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { supabase } from 'src/boot/supabase'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'

const $q = useQuasar()
const router = useRouter()
const loading = ref(false)
const newAvatarFile = ref<File | null>(null) 
const previewImage = ref('')
const phoneCode = ref('+32')
const myUserId = ref('')

const form = ref({
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  gender: '',
  birth_date: '', // Stockera "DD/MM/YYYY" pour l'affichage
  description: '',
  avatar_url: ''
})

const previewAvatar = computed(() => {
  if (previewImage.value) return previewImage.value
  if (form.value.avatar_url) return form.value.avatar_url
  return `https://ui-avatars.com/api/?name=${form.value.first_name}+${form.value.last_name}&background=e0e0e0&color=333`
})

onMounted(async () => {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return
  myUserId.value = user.id
  form.value.email = user.email || ''

  const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (data) {
    // On copie les données
    form.value = { ...form.value, ...data }

    // CONVERSION DATE : YYYY-MM-DD (Base) -> DD/MM/YYYY (Affichage)
    if (data.birth_date) {
      const [y, m, d] = data.birth_date.split('-')
      form.value.birth_date = `${d}/${m}/${y}`
    }
  }
})

const handleFileChange = (val: File | null | Event) => {
  const file = val as unknown as File
  if (file) {
    previewImage.value = URL.createObjectURL(file)
  }
}

const removeAvatar = () => {
  form.value.avatar_url = ''
  previewImage.value = ''
  newAvatarFile.value = null
}

const saveProfile = async () => {
  loading.value = true
  
  try {
    let finalAvatarUrl = form.value.avatar_url

    // Upload image
    if (newAvatarFile.value) {
      const file = newAvatarFile.value as unknown as File
      const fileExt = file.name.split('.').pop()
      const fileName = `${myUserId.value}-${Date.now()}.${fileExt}`
      const filePath = `${fileName}`

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file)

      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath)
      
      finalAvatarUrl = publicUrl
    }

    // CONVERSION DATE : DD/MM/YYYY (Affichage) -> YYYY-MM-DD (Base)
    let dbBirthDate = null
    if (form.value.birth_date && form.value.birth_date.length === 10) {
      const [d, m, y] = form.value.birth_date.split('/')
      dbBirthDate = `${y}-${m}-${d}`
    }

    // Sauvegarde Supabase
    const { error } = await supabase.from('profiles').upsert({
      id: myUserId.value,
      first_name: form.value.first_name,
      last_name: form.value.last_name,
      phone: form.value.phone,
      gender: form.value.gender,
      birth_date: dbBirthDate, // On envoie le format ISO
      description: form.value.description,
      avatar_url: finalAvatarUrl
    })

    if (error) throw error

    $q.notify({ type: 'positive', message: 'Profil mis à jour !' })
    router.back()

  } catch (err) {
    console.error(err)
    $q.notify({ type: 'negative', message: 'Erreur lors de la sauvegarde' })
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.opacity-0 { opacity: 0; }
.border-top { border-top: 1px solid #eee; }
:deep(.q-field__control) {
  border-radius: 12px !important;
}
</style>
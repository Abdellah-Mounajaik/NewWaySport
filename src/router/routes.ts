import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('layouts/MainLayout.vue'),
    children: [
      // --- ROUTES PUBLIQUES (Accessibles sans connexion) ---
      { path: '', component: () => import('pages/IndexPage.vue') },
      { path: 'register', component: () => import('pages/auth/RegisterPage.vue') },
      { path: 'login', component: () => import('pages/auth/LoginPage.vue') },
      { path: 'update-password', component: () => import('pages/auth/UpdatePasswordPage.vue') },
      
      // --- ROUTES PRIVÉES (Nécessitent une connexion) ---
      
      // 📂 DASHBOARDS
      { 
        path: 'dashboard', 
        component: () => import('pages/dashboards/DashboardPage.vue'),
        meta: { requiresAuth: true } 
      },
      {
        path: 'admin', 
        component: () => import('pages/dashboards/AdminDashboard.vue'),
        meta: { requiresAuth: true }
      },
      { 
        path: 'center', 
        component: () => import('pages/dashboards/CenterDashboard.vue'),
        meta: { requiresAuth: true }
      },

      // 📂 MATCHES
      { 
        path: 'join', 
        component: () => import('pages/matches/JoinSessionPage.vue'),
        meta: { requiresAuth: true } 
      },
      { 
        path: 'create', 
        component: () => import('pages/matches/CreateSessionPage.vue'),
        meta: { requiresAuth: true } 
      },
      { 
        path: 'create-session', 
        component: () => import('pages/matches/CreateSessionPage.vue'),
        meta: { requiresAuth: true }
      },
      { 
        path: 'my-matches', 
        component: () => import('pages/matches/MyMatchesPage.vue'),
        meta: { requiresAuth: true } 
      },

      // 📂 PROFILE
      { 
        path: 'profile', 
        component: () => import('pages/profile/ProfileMenuPage.vue'),
        meta: { requiresAuth: true } 
      },
      { 
        path: 'profile/edit', 
        component: () => import('pages/profile/EditProfilePage.vue'),
        meta: { requiresAuth: true } 
      },
      {
        path: 'search-friends',
        component: () => import('pages/profile/SearchFriendsPage.vue'),
        meta: { requiresAuth: true }
      },

      // 📂 MESSAGES
      {
        path: 'inbox',
        component: () => import('pages/messages/InboxPage.vue'),
        meta: { requiresAuth: true }
      },
      { 
        path: 'chat/:userId', 
        component: () => import('pages/messages/PrivateChatPage.vue'),
        meta: { requiresAuth: true } 
      },
      {
        path: 'group-chat/:id',
        component: () => import('pages/messages/GroupChatPage.vue'),
        meta: { requiresAuth: true }
      },
    ]
  },
  
  // Page 404 (Laissée à la racine des pages)
  {
    path: '/:catchAll(.*)*',
    component: () => import('pages/ErrorNotFound.vue'),
  },
];

export default routes;
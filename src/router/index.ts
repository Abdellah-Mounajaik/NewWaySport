import { defineRouter } from '#q-app/wrappers';
import { createMemoryHistory, createRouter, createWebHashHistory, createWebHistory } from 'vue-router';
import routes from './routes';
import { supabase } from 'src/boot/supabase';

export default defineRouter(function () {
  const createHistory = process.env.SERVER ? createMemoryHistory : (process.env.VUE_ROUTER_MODE === 'history' ? createWebHistory : createWebHashHistory);
  
  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,
    history: createHistory(process.env.VUE_ROUTER_BASE),
  });

  Router.beforeEach(async (to, from, next) => {
    const { data: { session } } = await supabase.auth.getSession();
    const isAuthenticated = !!session;
    const requiresAuth = to.matched.some(record => record.meta.requiresAuth);

    // 1. Redirection vers login si non authentifié sur une page protégée
    if (requiresAuth && !isAuthenticated) return next('/login');

    if (isAuthenticated) {
      const { data: profile } = await supabase.from('profiles').select('role').eq('id', session.user.id).single();
      const userRole = profile?.role || 'joueur';
      
      // 🚨 CORRECTION ICI : On retire /inbox et /profile qui sont des pages "Communes" !
      // (J'ai aussi corrigé /create-match en /create pour correspondre à ton routes.ts)
      const pagesPourJoueurs = ['/dashboard', '/join', '/my-matches', '/create', '/search-friends'];
      const pagesPourCentres = ['/center'];

      // 2. Redirection automatique selon le rôle après connexion (Login / Register / Accueil)
      if (to.path === '/' || to.path === '/login' || to.path === '/register') {
        if (userRole === 'admin') return next('/admin');
        if (userRole === 'centre') return next('/center');
        return next('/dashboard');
      }

      // 3. PROTECTION DES ROUTES
      
      // Bloquer l'accès à /admin pour ceux qui ne sont pas admin
      if (to.path === '/admin' && userRole !== 'admin') {
        return userRole === 'centre' ? next('/center') : next('/dashboard');
      }

      // Bloquer les pages EXCLUSIVEMENT joueurs pour les centres et admins
      if ((userRole === 'centre' || userRole === 'admin') && pagesPourJoueurs.includes(to.path)) {
        return userRole === 'admin' ? next('/admin') : next('/center');
      }

      // Bloquer la page centre pour les joueurs et admins
      if ((userRole === 'joueur' || userRole === 'admin') && pagesPourCentres.includes(to.path)) {
        return userRole === 'admin' ? next('/admin') : next('/dashboard');
      }
    }

    // Si la route n'est pas bloquée par les règles au-dessus, on laisse passer !
    next();
  });

  return Router;
});
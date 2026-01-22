// ==================== GESTIONNAIRE PWA ET NOTIFICATIONS ====================

class PWAManager {
  constructor() {
    this.swRegistration = null;
    this.notificationPermission = 'default';
    this.isOnline = navigator.onLine;
    this.deferredPrompt = null;
    
    this.init();
  }
  
  // ==================== INITIALISATION ====================
  async init() {
    console.log('🚀 Initialisation PWA Manager');
    
    // Enregistrer le Service Worker
    await this.registerServiceWorker();
    
    // Gérer l'installation PWA
    this.setupInstallPrompt();
    
    // Gérer les notifications
    this.setupNotifications();
    
    // Gérer la connexion
    this.setupNetworkMonitoring();
    
    // Écouter les mises à jour
    this.setupUpdateListener();
    
    // Afficher le statut PWA
    this.displayPWAStatus();
  }
  
  // ==================== SERVICE WORKER ====================
  async registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      console.warn('⚠️ Service Worker non supporté');
      return;
    }
    
    try {
      this.swRegistration = await navigator.serviceWorker.register('/service-worker.js', {
        scope: '/'
      });
      
      console.log('✅ Service Worker enregistré:', this.swRegistration.scope);
      
      // Vérifier les mises à jour toutes les heures
      setInterval(() => {
        this.swRegistration.update();
      }, 60 * 60 * 1000);
      
    } catch (error) {
      console.error('❌ Erreur enregistrement SW:', error);
    }
  }
  
  // ==================== INSTALLATION PWA ====================
  setupInstallPrompt() {
    window.addEventListener('beforeinstallprompt', (e) => {
      console.log('💾 Prompt d\'installation disponible');
      e.preventDefault();
      this.deferredPrompt = e;
      this.showInstallButton();
    });
    
    window.addEventListener('appinstalled', () => {
      console.log('✅ PWA installée avec succès');
      this.deferredPrompt = null;
      this.hideInstallButton();
      this.showToast('Application installée avec succès !', 'success');
    });
  }
  
  showInstallButton() {
    // Créer un bouton d'installation flottant
    const existingBtn = document.getElementById('pwa-install-btn');
    if (existingBtn) return;
    
    const installBtn = document.createElement('button');
    installBtn.id = 'pwa-install-btn';
    installBtn.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>
      </svg>
      <span>Installer l'app</span>
    `;
    installBtn.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: linear-gradient(135deg, #FF6B00, #E55D00);
      color: white;
      border: none;
      border-radius: 50px;
      padding: 12px 24px;
      font-weight: 600;
      font-size: 0.9rem;
      box-shadow: 0 8px 24px rgba(255, 107, 0, 0.4);
      cursor: pointer;
      z-index: 9999;
      display: flex;
      align-items: center;
      gap: 8px;
      animation: slideInUp 0.5s ease, pulse 2s infinite;
      transition: all 0.3s ease;
    `;
    
    installBtn.addEventListener('click', () => this.promptInstall());
    document.body.appendChild(installBtn);
    
    // Animation CSS
    const style = document.createElement('style');
    style.textContent = `
      @keyframes pulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.05); }
      }
      #pwa-install-btn:hover {
        transform: translateY(-4px) scale(1.05);
        box-shadow: 0 12px 32px rgba(255, 107, 0, 0.5);
      }
    `;
    document.head.appendChild(style);
  }
  
  hideInstallButton() {
    const btn = document.getElementById('pwa-install-btn');
    if (btn) {
      btn.style.animation = 'slideOutDown 0.3s ease';
      setTimeout(() => btn.remove(), 300);
    }
  }
  
  async promptInstall() {
    if (!this.deferredPrompt) {
      this.showToast('Installation déjà effectuée ou non disponible', 'info');
      return;
    }
    
    this.deferredPrompt.prompt();
    
    const { outcome } = await this.deferredPrompt.userChoice;
    console.log(`👤 Choix utilisateur: ${outcome}`);
    
    if (outcome === 'accepted') {
      this.showToast('Installation en cours...', 'success');
    }
    
    this.deferredPrompt = null;
  }
  
  // ==================== NOTIFICATIONS ====================
  setupNotifications() {
    if (!('Notification' in window)) {
      console.warn('⚠️ Notifications non supportées');
      return;
    }
    
    this.notificationPermission = Notification.permission;
    console.log('🔔 Permission notifications:', this.notificationPermission);
  }
  
  async requestNotificationPermission() {
    if (!('Notification' in window)) {
      this.showToast('Notifications non supportées sur ce navigateur', 'error');
      return false;
    }
    
    if (Notification.permission === 'granted') {
      console.log('✅ Permission notifications déjà accordée');
      return true;
    }
    
    if (Notification.permission === 'denied') {
      this.showToast('Notifications bloquées. Activez-les dans les paramètres du navigateur.', 'error');
      return false;
    }
    
    try {
      const permission = await Notification.requestPermission();
      this.notificationPermission = permission;
      
      if (permission === 'granted') {
        this.showToast('Notifications activées !', 'success');
        await this.subscribeToPushNotifications();
        return true;
      } else {
        this.showToast('Permission refusée', 'error');
        return false;
      }
    } catch (error) {
      console.error('❌ Erreur demande permission:', error);
      return false;
    }
  }
  
  async subscribeToPushNotifications() {
    if (!this.swRegistration) {
      console.warn('⚠️ Service Worker non enregistré');
      return null;
    }
    
    try {
      // Clé publique VAPID (à remplacer par votre vraie clé)
      const vapidPublicKey = 'BFVcbJuXhol9F6vYJ52l7R7O2YcPhOSy5KGWqUBmZp5c1zkSPK2wgR-hnnI4qglEe2RbaF_p5TMqG0skL7fshSo';
      
      const subscription = await this.swRegistration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(vapidPublicKey)
      });
      
      console.log('✅ Abonnement push créé:', subscription);
      
      // Envoyer l'abonnement au serveur
      await this.sendSubscriptionToServer(subscription);
      
      return subscription;
    } catch (error) {
      console.error('❌ Erreur abonnement push:', error);
      return null;
    }
  }
  
  async sendSubscriptionToServer(subscription) {
    // Envoyer à votre backend (Supabase Edge Function)
    try {
      const response = await fetch('https://votre-projet.supabase.co/functions/v1/push-subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subscription: subscription,
          userId: localStorage.getItem('oda_user_id')
        })
      });
      
      if (response.ok) {
        console.log('✅ Abonnement envoyé au serveur');
        localStorage.setItem('push_subscription', JSON.stringify(subscription));
      }
    } catch (error) {
      console.error('❌ Erreur envoi abonnement:', error);
    }
  }
  
  // Envoyer une notification locale
  async showNotification(title, options = {}) {
    if (!this.swRegistration) {
      console.warn('⚠️ Service Worker non disponible');
      return;
    }
    
    const defaultOptions = {
      body: options.body || '',
      icon: options.icon || '/icons/icon-192x192.png',
      badge: options.badge || '/icons/badge-72x72.png',
      vibrate: options.vibrate || [200, 100, 200],
      tag: options.tag || 'oda-notification',
      requireInteraction: options.requireInteraction || false,
      actions: options.actions || [],
      data: options.data || {}
    };
    
    try {
      await this.swRegistration.showNotification(title, defaultOptions);
      console.log('🔔 Notification affichée:', title);
    } catch (error) {
      console.error('❌ Erreur affichage notification:', error);
    }
  }
  
  // ==================== ÉCOUTE EN TEMPS RÉEL (SUPABASE) ====================
  setupRealtimeListeners(supabase) {
    console.log('🔄 Configuration des listeners temps réel');
    
    // Écouter les nouveaux produits
    const productsChannel = supabase
      .channel('products-changes')
      .on('postgres_changes', 
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'produits',
          filter: 'statut=eq.published'
        }, 
        (payload) => {
          console.log('🆕 Nouveau produit:', payload.new);
          this.handleNewProduct(payload.new);
        }
      )
      .subscribe();
    
    // Écouter les nouveaux likes
    const likesChannel = supabase
      .channel('likes-changes')
      .on('postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'product_likes'
        },
        (payload) => {
          console.log('👍 Changement like:', payload);
          this.handleLikeChange(payload);
        }
      )
      .subscribe();
    
    // Écouter les nouveaux commentaires
    const commentsChannel = supabase
      .channel('comments-changes')
      .on('postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'product_comments'
        },
        (payload) => {
          console.log('💬 Nouveau commentaire:', payload.new);
          this.handleNewComment(payload.new);
        }
      )
      .subscribe();
  }
  
  handleNewProduct(product) {
    const settings = this.getUserSettings();
    
    if (settings.notifications.newProducts) {
      this.showNotification('🆕 Nouveau produit !', {
        body: `${product.nom} - ${product.prix} FCFA`,
        tag: `product-${product.id}`,
        data: { url: `/produit.html?id=${product.id}`, productId: product.id },
        actions: [
          { action: 'view', title: 'Voir', icon: '/icons/eye-icon.png' },
          { action: 'close', title: 'Plus tard', icon: '/icons/close-icon.png' }
        ]
      });
    }
  }
  
  handleLikeChange(payload) {
    // Notification si quelqu'un like un produit dans vos favoris
    const favorites = new Set(JSON.parse(localStorage.getItem('oda_favorites') || '[]'));
    
    if (favorites.has(payload.new?.product_id)) {
      this.showNotification('❤️ Produit populaire !', {
        body: 'Un de vos produits favoris gagne en popularité',
        tag: `like-${payload.new.product_id}`
      });
    }
  }
  
  handleNewComment(comment) {
    // Notification pour les produits suivis
    const watchedProducts = JSON.parse(localStorage.getItem('watched_products') || '[]');
    
    if (watchedProducts.includes(comment.product_id)) {
      this.showNotification('💬 Nouveau commentaire', {
        body: `${comment.user_name}: ${comment.comment.substring(0, 50)}...`,
        tag: `comment-${comment.id}`,
        data: { url: `/produit.html?id=${comment.product_id}` }
      });
    }
  }
  
  // ==================== MONITORING RÉSEAU ====================
  setupNetworkMonitoring() {
    window.addEventListener('online', () => {
      console.log('🌐 Connexion rétablie');
      this.isOnline = true;
      this.showToast('✅ Connexion rétablie', 'success');
      this.syncPendingActions();
    });
    
    window.addEventListener('offline', () => {
      console.log('📴 Hors ligne');
      this.isOnline = false;
      this.showToast('📴 Mode hors ligne activé', 'info');
    });
  }
  
  async syncPendingActions() {
    if (!this.swRegistration || !this.swRegistration.sync) {
      console.warn('⚠️ Background Sync non supporté');
      return;
    }
    
    try {
      await this.swRegistration.sync.register('sync-favorites');
      await this.swRegistration.sync.register('sync-likes');
      await this.swRegistration.sync.register('sync-comments');
      console.log('🔄 Synchronisation programmée');
    } catch (error) {
      console.error('❌ Erreur sync:', error);
    }
  }
  
  // ==================== MISES À JOUR ====================
  setupUpdateListener() {
    if (!this.swRegistration) return;
    
    this.swRegistration.addEventListener('updatefound', () => {
      const newWorker = this.swRegistration.installing;
      
      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
          console.log('🆕 Nouvelle version disponible');
          this.showUpdateNotification();
        }
      });
    });
  }
  
  showUpdateNotification() {
    const updateBanner = document.createElement('div');
    updateBanner.id = 'update-banner';
    updateBanner.innerHTML = `
      <div style="
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: linear-gradient(135deg, #10B981, #059669);
        color: white;
        padding: 16px 24px;
        border-radius: 50px;
        box-shadow: 0 8px 24px rgba(16, 185, 129, 0.4);
        z-index: 10000;
        display: flex;
        align-items: center;
        gap: 16px;
        animation: slideInUp 0.5s ease;
      ">
        <span style="font-weight: 600;">🆕 Nouvelle version disponible !</span>
        <button onclick="pwaManager.updateApp()" style="
          background: white;
          color: #059669;
          border: none;
          padding: 8px 16px;
          border-radius: 20px;
          font-weight: 600;
          cursor: pointer;
        ">
          Mettre à jour
        </button>
        <button onclick="this.closest('#update-banner').remove()" style="
          background: transparent;
          color: white;
          border: 2px solid white;
          padding: 8px 16px;
          border-radius: 20px;
          font-weight: 600;
          cursor: pointer;
        ">
          Plus tard
        </button>
      </div>
    `;
    document.body.appendChild(updateBanner);
  }
  
  updateApp() {
    if (!this.swRegistration || !this.swRegistration.waiting) return;
    
    this.swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    window.location.reload();
  }
  
  // ==================== UTILITAIRES ====================
  urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/\-/g, '+')
      .replace(/_/g, '/');
    
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }
  
  getUserSettings() {
    try {
      return JSON.parse(localStorage.getItem('oda_user_settings') || '{}');
    } catch {
      return { notifications: { newProducts: true, promotions: true, messages: true } };
    }
  }
  
  showToast(message, type = 'info') {
    if (typeof showToast === 'function') {
      showToast(message, type);
    } else {
      console.log(`[${type.toUpperCase()}] ${message}`);
    }
  }
  
  displayPWAStatus() {
    const isPWA = window.matchMedia('(display-mode: standalone)').matches;
    const hasNotifications = Notification.permission === 'granted';
    
    console.log('📱 Mode PWA:', isPWA ? 'OUI' : 'NON');
    console.log('🔔 Notifications:', hasNotifications ? 'ACTIVÉES' : 'DÉSACTIVÉES');
    console.log('🌐 En ligne:', this.isOnline ? 'OUI' : 'NON');
  }
}

// ==================== INITIALISATION GLOBALE ====================
let pwaManager;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    pwaManager = new PWAManager();
    window.pwaManager = pwaManager;
  });
} else {
  pwaManager = new PWAManager();
  window.pwaManager = pwaManager;
}

console.log('✅ PWA Manager chargé');
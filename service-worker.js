// ==================== CONFIGURATION ====================
const CACHE_NAME = 'oda-marketplace-v1.0.0';
const RUNTIME_CACHE = 'oda-runtime-v1';
const IMAGE_CACHE = 'oda-images-v1';

const STATIC_ASSETS = [
  '/oda-achats.html',
  '/payement.html',
  '/index.html',
  '/favorie.html',
  '/boutique.html',
  '/produit.html',
  '/oda-shop-styles.css',
  '/offline.html',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png'
];

// ==================== INSTALLATION ====================
self.addEventListener('install', (event) => {
  console.log('🔧 Service Worker: Installation');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('📦 Cache ouvert, ajout des assets statiques...');
        return cache.addAll(STATIC_ASSETS.map(url => new Request(url, { cache: 'reload' })));
      })
      .then(() => {
        console.log('✅ Assets statiques mis en cache');
        return self.skipWaiting();
      })
      .catch(err => {
        console.error('❌ Erreur installation SW:', err);
      })
  );
});

// ==================== ACTIVATION ====================
self.addEventListener('activate', (event) => {
  console.log('🚀 Service Worker: Activation');
  
  event.waitUntil(
    caches.keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames
            .filter(name => name !== CACHE_NAME && name !== RUNTIME_CACHE && name !== IMAGE_CACHE)
            .map(name => {
              console.log('🗑️ Suppression ancien cache:', name);
              return caches.delete(name);
            })
        );
      })
      .then(() => {
        console.log('✅ Service Worker activé');
        return self.clients.claim();
      })
  );
});

// ==================== STRATÉGIES DE CACHE ====================

// Network First (pour API/données dynamiques)
const networkFirst = async (request) => {
  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse && networkResponse.status === 200) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    const cachedResponse = await caches.match(request);
    return cachedResponse || caches.match('/offline.html');
  }
};

// Cache First (pour assets statiques)
const cacheFirst = async (request) => {
  const cachedResponse = await caches.match(request);
  
  if (cachedResponse) {
    return cachedResponse;
  }
  
  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse && networkResponse.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    return caches.match('/offline.html');
  }
};

// Stale While Revalidate (pour images)
const staleWhileRevalidate = async (request) => {
  const cachedResponse = await caches.match(request);
  
  const fetchPromise = fetch(request).then(networkResponse => {
    if (networkResponse && networkResponse.status === 200) {
      const cache = caches.open(IMAGE_CACHE);
      cache.then(c => c.put(request, networkResponse.clone()));
    }
    return networkResponse;
  });
  
  return cachedResponse || fetchPromise;
};

// ==================== FETCH HANDLER ====================
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Ignorer les requêtes non-HTTP
  if (!url.protocol.startsWith('http')) {
    return;
  }
  
  // Stratégie selon le type de ressource
  if (request.url.includes('/api/') || request.url.includes('supabase.co')) {
    // API: Network First
    event.respondWith(networkFirst(request));
  } else if (request.destination === 'image') {
    // Images: Stale While Revalidate
    event.respondWith(staleWhileRevalidate(request));
  } else {
    // Autres: Cache First
    event.respondWith(cacheFirst(request));
  }
});

// ==================== NOTIFICATIONS PUSH ====================
self.addEventListener('push', (event) => {
  console.log('🔔 Notification Push reçue');
  
  let data = {};
  
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = {
        title: 'ODA Marketplace',
        body: event.data.text() || 'Nouvelle notification',
        icon: '/icons/icon-192x192.png'
      };
    }
  }
  
  const options = {
    body: data.body || 'Vous avez une nouvelle notification',
    icon: data.icon || '/icons/icon-192x192.png',
    badge: '/icons/badge-72x72.png',
    vibrate: [200, 100, 200],
    tag: data.tag || 'oda-notification',
    requireInteraction: false,
    actions: data.actions || [
      {
        action: 'open',
        title: 'Ouvrir',
        icon: '/icons/open-icon.png'
      },
      {
        action: 'close',
        title: 'Fermer',
        icon: '/icons/close-icon.png'
      }
    ],
    data: {
      url: data.url || '/oda-achats.html',
      dateOfArrival: Date.now(),
      primaryKey: data.primaryKey || 1
    }
  };
  
  event.waitUntil(
    self.registration.showNotification(data.title || 'ODA Marketplace', options)
  );
});

// ==================== CLIC SUR NOTIFICATION ====================
self.addEventListener('notificationclick', (event) => {
  console.log('👆 Clic sur notification');
  
  event.notification.close();
  
  if (event.action === 'close') {
    return;
  }
  
  const urlToOpen = event.notification.data?.url || '/oda-achats.html';
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(clientList => {
        // Chercher si une fenêtre est déjà ouverte
        for (let client of clientList) {
          if (client.url === urlToOpen && 'focus' in client) {
            return client.focus();
          }
        }
        
        // Sinon, ouvrir une nouvelle fenêtre
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});

// ==================== SYNCHRONISATION EN ARRIÈRE-PLAN ====================
self.addEventListener('sync', (event) => {
  console.log('🔄 Synchronisation:', event.tag);
  
  if (event.tag === 'sync-favorites') {
    event.waitUntil(syncFavorites());
  } else if (event.tag === 'sync-likes') {
    event.waitUntil(syncLikes());
  } else if (event.tag === 'sync-comments') {
    event.waitUntil(syncComments());
  }
});

async function syncFavorites() {
  try {
    console.log('💾 Synchronisation des favoris...');
    // Logique de synchronisation
    return Promise.resolve();
  } catch (error) {
    console.error('❌ Erreur sync favoris:', error);
    return Promise.reject(error);
  }
}

async function syncLikes() {
  try {
    console.log('👍 Synchronisation des likes...');
    // Logique de synchronisation
    return Promise.resolve();
  } catch (error) {
    console.error('❌ Erreur sync likes:', error);
    return Promise.reject(error);
  }
}

async function syncComments() {
  try {
    console.log('💬 Synchronisation des commentaires...');
    // Logique de synchronisation
    return Promise.resolve();
  } catch (error) {
    console.error('❌ Erreur sync commentaires:', error);
    return Promise.reject(error);
  }
}

// ==================== MESSAGES ====================
self.addEventListener('message', (event) => {
  console.log('📨 Message reçu:', event.data);
  
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then(cacheNames => {
        return Promise.all(
          cacheNames.map(cacheName => caches.delete(cacheName))
        );
      })
    );
  }
});

console.log('✅ Service Worker ODA Marketplace chargé');
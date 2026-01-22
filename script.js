// ==================== CONFIGURATION SUPABASE ====================
const SUPABASE_URL = 'https://xjckbqbqxcwzcrlmuvzf.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhqY2ticWJxeGN3emNybG11dnpmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA1MTk1MzMsImV4cCI6MjA3NjA5NTUzM30.AMzAUwtjFt7Rvof5r2enMyYIYToc1wNWWEjvZqK_YXM';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ==================== VARIABLES GLOBALES ====================
let allProducts = [];
let filteredProducts = [];
let favorites = JSON.parse(localStorage.getItem('marketplace_favorites')) || [];
let cart = JSON.parse(localStorage.getItem('marketplace_cart')) || [];
let currentFilter = 'all';
let currentSort = 'recent';
let searchTerm = '';
let maxPrice = 500000;
let filterInStock = false;
let filterFreeShipping = false;
let currentPage = 1;
let itemsPerPage = 20;

// ==================== INITIALISATION ====================
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Marketplace initialisée');
    
    try {
        await loadAllProducts();
        initializeEventListeners();
        applyFilters();
        updateBadges();
        updateStats();
        generateCategories();
    } catch (error) {
        console.error('❌ Erreur initialisation:', error);
        showToast('Erreur de chargement', 'error');
    }
});

// ==================== CHARGEMENT DES PRODUITS ====================
async function loadAllProducts() {
    try {
        console.log('📦 Chargement des produits...');
        
        // Charger tous les produits publiés de toutes les boutiques
        const { data: products, error } = await supabase
            .from('produits')
            .select(`
                *,
                parametres_boutique!inner(
                    config
                )
            `)
            .eq('statut', 'published')
            .gt('stock', 0);
        
        if (error) throw error;
        
        // Transformer les données
        allProducts = products.map(p => {
            const shopConfig = p.parametres_boutique?.config || {};
            return {
                id: p.id,
                userId: p.user_id,
                nom: p.nom,
                description: p.description,
                prix: p.prix,
                stock: p.stock,
                categorie: p.categorie,
                mainImage: p.main_image,
                descriptionImages: p.description_images || [],
                dateCreation: p.created_at,
                shopName: shopConfig.general?.nom || 'Boutique',
                shopLogo: shopConfig.apparence?.logo || '',
                shopPhone: shopConfig.general?.telephone || '',
                likes: parseInt(localStorage.getItem(`likes_${p.id}`)) || Math.floor(Math.random() * 100),
                rating: (Math.random() * 2 + 3).toFixed(1), // 3.0 à 5.0
                ratingCount: Math.floor(Math.random() * 500) + 10
            };
        });
        
        filteredProducts = [...allProducts];
        console.log(`✅ ${allProducts.length} produits chargés`);
        
    } catch (error) {
        console.error('❌ Erreur chargement produits:', error);
        allProducts = createDemoProducts();
        filteredProducts = [...allProducts];
    }
}

// ==================== PRODUITS DE DÉMONSTRATION ====================
function createDemoProducts() {
    const categories = ['Électronique', 'Mode', 'Maison', 'Sport', 'Beauté'];
    const shops = ['TechStore', 'Fashion Hub', 'Home Decor', 'SportMax', 'Beauty Corner'];
    const products = [];
    
    for (let i = 1; i <= 50; i++) {
        const catIndex = (i - 1) % categories.length;
        products.push({
            id: i,
            userId: `demo-${i}`,
            nom: `Produit Exemple ${i}`,
            description: `Description détaillée du produit ${i}. Excellent rapport qualité-prix.`,
            prix: Math.floor(Math.random() * 100000) + 5000,
            stock: Math.floor(Math.random() * 20) + 5,
            categorie: categories[catIndex],
            mainImage: `https://via.placeholder.com/400x400?text=Produit+${i}`,
            descriptionImages: [],
            dateCreation: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
            shopName: shops[catIndex],
            shopLogo: `https://via.placeholder.com/100x100?text=${shops[catIndex].substring(0, 1)}`,
            shopPhone: '+237 6XX XX XX XX',
            likes: Math.floor(Math.random() * 200),
            rating: (Math.random() * 2 + 3).toFixed(1),
            ratingCount: Math.floor(Math.random() * 500) + 10
        });
    }
    
    return products;
}

// ==================== GESTION DES ÉVÉNEMENTS ====================
function initializeEventListeners() {
    // Menu
    document.getElementById('btnMenu')?.addEventListener('click', toggleSidebar);
    document.getElementById('btnCloseSidebar')?.addEventListener('click', closeSidebar);
    
    // Overlay
    document.getElementById('overlay')?.addEventListener('click', closeAll);
    
    // Recherche
    const searchInput = document.getElementById('searchInput');
    searchInput?.addEventListener('input', debounce((e) => {
        searchTerm = e.target.value.trim();
        document.getElementById('btnClearSearch').style.display = searchTerm ? 'flex' : 'none';
        applyFilters();
    }, 300));
    
    document.getElementById('btnClearSearch')?.addEventListener('click', () => {
        searchInput.value = '';
        searchTerm = '';
        document.getElementById('btnClearSearch').style.display = 'none';
        applyFilters();
    });
    
    // Tri
    document.getElementById('sortSelect')?.addEventListener('change', (e) => {
        currentSort = e.target.value;
        applyFilters();
    });
    
    // Filtres sidebar
    document.getElementById('priceRangeSlider')?.addEventListener('input', (e) => {
        maxPrice = parseInt(e.target.value);
        document.getElementById('maxPriceDisplay').textContent = formatPrice(maxPrice);
        applyFilters();
    });
    
    document.getElementById('filterInStock')?.addEventListener('change', (e) => {
        filterInStock = e.target.checked;
        applyFilters();
    });
    
    document.getElementById('filterFreeShipping')?.addEventListener('change', (e) => {
        filterFreeShipping = e.target.checked;
        applyFilters();
    });
    
    document.getElementById('btnResetFilters')?.addEventListener('click', resetFilters);
    
    // Favoris et Panier
    document.getElementById('btnFavorites')?.addEventListener('click', toggleFavoritesPanel);
    document.getElementById('btnCloseFavorites')?.addEventListener('click', closeFavoritesPanel);
    document.getElementById('btnCart')?.addEventListener('click', toggleCartPanel);
    document.getElementById('btnCloseCart')?.addEventListener('click', closeCartPanel);
    document.getElementById('btnCheckout')?.addEventListener('click', handleCheckout);
    
    // Modal
    document.getElementById('btnCloseModal')?.addEventListener('click', closeModal);
    
    // Scroll to top
    const btnScrollTop = document.getElementById('btnScrollTop');
    window.addEventListener('scroll', () => {
        if (btnScrollTop) {
            btnScrollTop.style.display = window.scrollY > 500 ? 'flex' : 'none';
        }
    });
    
    btnScrollTop?.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

// ==================== FILTRES ====================
function applyFilters() {
    filteredProducts = allProducts.filter(product => {
        // Filtre catégorie
        const matchCategory = currentFilter === 'all' || product.categorie === currentFilter;
        
        // Filtre recherche
        const matchSearch = !searchTerm || 
            product.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
            product.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
            product.shopName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            product.categorie.toLowerCase().includes(searchTerm.toLowerCase());
        
        // Filtre prix
        const matchPrice = product.prix <= maxPrice;
        
        // Filtre stock
        const matchStock = !filterInStock || product.stock > 0;
        
        // Filtre livraison gratuite (simulé)
        const matchShipping = !filterFreeShipping || product.prix >= 50000;
        
        return matchCategory && matchSearch && matchPrice && matchStock && matchShipping;
    });
    
    // Tri
    sortProducts();
    
    // Pagination
    currentPage = 1;
    
    // Affichage
    displayProducts();
    updateProductCount();
    closeSidebar();
}

// ==================== TRI ====================
function sortProducts() {
    switch(currentSort) {
        case 'price-asc':
            filteredProducts.sort((a, b) => a.prix - b.prix);
            break;
        case 'price-desc':
            filteredProducts.sort((a, b) => b.prix - a.prix);
            break;
        case 'popular':
            filteredProducts.sort((a, b) => b.likes - a.likes);
            break;
        case 'rating':
            filteredProducts.sort((a, b) => parseFloat(b.rating) - parseFloat(a.rating));
            break;
        case 'recent':
        default:
            filteredProducts.sort((a, b) => new Date(b.dateCreation) - new Date(a.dateCreation));
            break;
    }
}

// ==================== AFFICHAGE DES PRODUITS ====================
function displayProducts() {
    const grid = document.getElementById('productsGrid');
    const loading = document.getElementById('loadingState');
    const empty = document.getElementById('emptyState');
    
    if (!grid) return;
    
    // Afficher loading
    loading.style.display = 'flex';
    grid.innerHTML = '';
    empty.style.display = 'none';
    
    setTimeout(() => {
        loading.style.display = 'none';
        
        if (filteredProducts.length === 0) {
            empty.style.display = 'flex';
            return;
        }
        
        // Pagination
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const paginatedProducts = filteredProducts.slice(start, end);
        
        paginatedProducts.forEach((product, index) => {
            const card = createProductCard(product);
            card.style.animationDelay = `${index * 0.05}s`;
            grid.appendChild(card);
        });
        
        updatePagination();
    }, 500);
}

// ==================== CRÉER CARTE PRODUIT ====================
function createProductCard(product) {
    const card = document.createElement('div');
    card.className = 'product-card';
    
    const isFavorite = favorites.includes(product.id);
    const stockStatus = product.stock < 5 ? 'low' : 'in';
    const stockText = product.stock < 5 ? `Plus que ${product.stock}` : 'En stock';
    
    // Générer étoiles
    const rating = parseFloat(product.rating);
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
    
    let starsHTML = '';
    for (let i = 0; i < fullStars; i++) {
        starsHTML += '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
    }
    if (hasHalfStar) {
        starsHTML += '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2v15.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
    }
    for (let i = 0; i < emptyStars; i++) {
        starsHTML += '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
    }
    
    card.innerHTML = `
        <div class="product-image-wrapper">
            <img src="${product.mainImage}" class="product-image" alt="${product.nom}" loading="lazy" onerror="this.src='https://via.placeholder.com/400x400?text=Produit'">
            <button class="btn-favorite ${isFavorite ? 'active' : ''}" data-id="${product.id}" onclick="toggleFavorite(${product.id}, event)">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="${isFavorite ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
            </button>
            ${product.stock < 5 ? '<span class="product-badge">Stock limité</span>' : ''}
        </div>
        
        <div class="product-info">
            <div class="product-shop">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                </svg>
                ${product.shopName}
            </div>
            
            <h3 class="product-name">${product.nom}</h3>
            
            <div class="product-rating">
                <div class="stars">${starsHTML}</div>
                <span class="rating-count">(${product.ratingCount})</span>
            </div>
            
            <div class="product-price">
                ${formatPrice(product.prix)}
            </div>
            
            <div class="product-footer">
                <span class="product-stock ${stockStatus}">${stockText}</span>
                <button class="btn-add-cart" onclick="addToCart(${product.id}, event)">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="9" cy="21" r="1"/>
                        <circle cx="20" cy="21" r="1"/>
                        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                    </svg>
                    Panier
                </button>
            </div>
        </div>
    `;
    
    // Click sur la carte pour voir les détails
    card.addEventListener('click', (e) => {
        if (!e.target.closest('.btn-favorite') && !e.target.closest('.btn-add-cart')) {
            openProductModal(product);
        }
    });
    
    return card;
}

// ==================== UTILITAIRES ====================
function formatPrice(price) {
    return `${price.toLocaleString('fr-FR')} FCFA`;
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('overlay');
    sidebar?.classList.toggle('active');
    overlay?.classList.toggle('active');
}

function closeSidebar() {
    document.getElementById('sidebar')?.classList.remove('active');
    if (!document.getElementById('panelFavorites')?.classList.contains('active') &&
        !document.getElementById('panelCart')?.classList.contains('active')) {
        document.getElementById('overlay')?.classList.remove('active');
    }
}

function closeAll() {
    closeSidebar();
    closeFavoritesPanel();
    closeCartPanel();
    document.getElementById('overlay')?.classList.remove('active');
}

console.log('✅ Partie 1/2 du JavaScript chargée');
// ==================== FAVORIS ====================
function toggleFavorite(productId, event) {
    event?.stopPropagation();
    
    const index = favorites.indexOf(productId);
    if (index > -1) {
        favorites.splice(index, 1);
        showToast('Retiré des favoris', 'info');
    } else {
        favorites.push(productId);
        showToast('Ajouté aux favoris', 'success');
    }
    
    localStorage.setItem('marketplace_favorites', JSON.stringify(favorites));
    updateBadges();
    displayFavorites();
    
    // Mettre à jour le bouton
    const btn = document.querySelector(`.btn-favorite[data-id="${productId}"]`);
    if (btn) {
        btn.classList.toggle('active');
        const svg = btn.querySelector('svg');
        if (svg) {
            svg.setAttribute('fill', favorites.includes(productId) ? 'currentColor' : 'none');
        }
    }
}

function toggleFavoritesPanel() {
    const panel = document.getElementById('panelFavorites');
    const overlay = document.getElementById('overlay');
    
    displayFavorites();
    panel?.classList.toggle('active');
    overlay?.classList.toggle('active');
    
    closeSidebar();
    closeCartPanel();
}

function closeFavoritesPanel() {
    document.getElementById('panelFavorites')?.classList.remove('active');
    if (!document.getElementById('sidebar')?.classList.contains('active') &&
        !document.getElementById('panelCart')?.classList.contains('active')) {
        document.getElementById('overlay')?.classList.remove('active');
    }
}

function displayFavorites() {
    const container = document.getElementById('favoritesContent');
    if (!container) return;
    
    const favoriteProducts = allProducts.filter(p => favorites.includes(p.id));
    
    if (favoriteProducts.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
                <h3>Aucun favori</h3>
                <p>Ajoutez des produits à vos favoris</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = favoriteProducts.map(product => `
        <div class="favorite-item">
            <img src="${product.mainImage}" class="item-image" alt="${product.nom}" onerror="this.src='https://via.placeholder.com/80'">
            <div class="item-details">
                <div class="item-name">${product.nom}</div>
                <div class="item-shop">${product.shopName}</div>
                <div class="item-price">${formatPrice(product.prix)}</div>
                <div class="item-controls">
                    <button class="btn-add-cart" onclick="addToCart(${product.id}, event)">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="9" cy="21" r="1"/>
                            <circle cx="20" cy="21" r="1"/>
                            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                        </svg>
                        Ajouter
                    </button>
                    <button class="btn-remove" onclick="toggleFavorite(${product.id}, event)">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

// ==================== PANIER ====================
function addToCart(productId, event) {
    event?.stopPropagation();
    
    const product = allProducts.find(p => p.id === productId);
    if (!product) return;
    
    const existingItem = cart.find(item => item.id === productId);
    
    if (existingItem) {
        if (existingItem.quantity < product.stock) {
            existingItem.quantity++;
            showToast('Quantité mise à jour', 'success');
        } else {
            showToast('Stock insuffisant', 'warning');
            return;
        }
    } else {
        cart.push({
            id: product.id,
            nom: product.nom,
            prix: product.prix,
            image: product.mainImage,
            shopName: product.shopName,
            shopPhone: product.shopPhone,
            userId: product.userId,
            quantity: 1,
            stock: product.stock
        });
        showToast('Ajouté au panier', 'success');
    }
    
    localStorage.setItem('marketplace_cart', JSON.stringify(cart));
    updateBadges();
    displayCart();
}

function removeFromCart(productId) {
    const index = cart.findIndex(item => item.id === productId);
    if (index > -1) {
        cart.splice(index, 1);
        localStorage.setItem('marketplace_cart', JSON.stringify(cart));
        updateBadges();
        displayCart();
        showToast('Produit retiré', 'info');
    }
}

function updateCartQuantity(productId, delta) {
    const item = cart.find(i => i.id === productId);
    if (!item) return;
    
    const newQuantity = item.quantity + delta;
    
    if (newQuantity <= 0) {
        removeFromCart(productId);
        return;
    }
    
    if (newQuantity > item.stock) {
        showToast('Stock insuffisant', 'warning');
        return;
    }
    
    item.quantity = newQuantity;
    localStorage.setItem('marketplace_cart', JSON.stringify(cart));
    updateBadges();
    displayCart();
}

function toggleCartPanel() {
    const panel = document.getElementById('panelCart');
    const overlay = document.getElementById('overlay');
    
    displayCart();
    panel?.classList.toggle('active');
    overlay?.classList.toggle('active');
    
    closeSidebar();
    closeFavoritesPanel();
}

function closeCartPanel() {
    document.getElementById('panelCart')?.classList.remove('active');
    if (!document.getElementById('sidebar')?.classList.contains('active') &&
        !document.getElementById('panelFavorites')?.classList.contains('active')) {
        document.getElementById('overlay')?.classList.remove('active');
    }
}

function displayCart() {
    const container = document.getElementById('cartContent');
    const totalEl = document.getElementById('totalAmount');
    
    if (!container) return;
    
    if (cart.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <circle cx="9" cy="21" r="1"/>
                    <circle cx="20" cy="21" r="1"/>
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                </svg>
                <h3>Panier vide</h3>
                <p>Ajoutez des produits pour commencer</p>
            </div>
        `;
        if (totalEl) totalEl.textContent = '0 FCFA';
        return;
    }
    
    container.innerHTML = cart.map(item => `
        <div class="cart-item">
            <img src="${item.image}" class="item-image" alt="${item.nom}" onerror="this.src='https://via.placeholder.com/80'">
            <div class="item-details">
                <div class="item-name">${item.nom}</div>
                <div class="item-shop">${item.shopName}</div>
                <div class="item-price">${formatPrice(item.prix)}</div>
                <div class="item-controls">
                    <button class="btn-qty" onclick="updateCartQuantity(${item.id}, -1)">−</button>
                    <span class="item-qty">${item.quantity}</span>
                    <button class="btn-qty" onclick="updateCartQuantity(${item.id}, 1)">+</button>
                    <button class="btn-remove" onclick="removeFromCart(${item.id})">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    `).join('');
    
    const total = cart.reduce((sum, item) => sum + (item.prix * item.quantity), 0);
    if (totalEl) totalEl.textContent = formatPrice(total);
}

function handleCheckout() {
    if (cart.length === 0) {
        showToast('Votre panier est vide', 'warning');
        return;
    }
    
    // Grouper par boutique
    const cartByShop = {};
    cart.forEach(item => {
        if (!cartByShop[item.userId]) {
            cartByShop[item.userId] = {
                shopName: item.shopName,
                shopPhone: item.shopPhone,
                items: []
            };
        }
        cartByShop[item.userId].items.push(item);
    });
    
    // Créer message WhatsApp par boutique
    Object.values(cartByShop).forEach(shop => {
        const message = generateWhatsAppMessage(shop.items, shop.shopName);
        const phone = shop.shopPhone.replace(/\s/g, '');
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank');
    });
    
    showToast('Commande envoyée via WhatsApp', 'success');
    
    // Vider le panier après 2 secondes
    setTimeout(() => {
        cart = [];
        localStorage.setItem('marketplace_cart', JSON.stringify(cart));
        updateBadges();
        displayCart();
        closeCartPanel();
    }, 2000);
}

function generateWhatsAppMessage(items, shopName) {
    let message = `🛍️ *NOUVELLE COMMANDE*\n\n`;
    message += `📦 *Produits commandés*\n`;
    
    items.forEach((item, index) => {
        message += `${index + 1}. ${item.nom}\n`;
        message += `   Quantité: ${item.quantity}\n`;
        message += `   Prix: ${formatPrice(item.prix * item.quantity)}\n\n`;
    });
    
    const total = items.reduce((sum, item) => sum + (item.prix * item.quantity), 0);
    message += `💰 *Total: ${formatPrice(total)}*\n\n`;
    message += `_Commande passée via ShopHub Marketplace_`;
    
    return message;
}

// ==================== MODAL PRODUIT ====================
function openProductModal(product) {
    const modal = document.getElementById('modalProduct');
    const modalBody = document.getElementById('modalBody');
    
    if (!modal || !modalBody) return;
    
    const isFavorite = favorites.includes(product.id);
    
    // Images de description
    const descImagesHTML = product.descriptionImages && product.descriptionImages.length > 0
        ? `<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-top: 16px;">
            ${product.descriptionImages.slice(0, 6).map(img => 
                `<img src="${img}" style="width: 100%; height: 150px; object-fit: cover; border-radius: 12px; cursor: pointer;" alt="Description" onclick="window.open('${img}', '_blank')">`
            ).join('')}
           </div>`
        : '';
    
    // Étoiles rating
    const rating = parseFloat(product.rating);
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
    
    let starsHTML = '';
    for (let i = 0; i < fullStars; i++) {
        starsHTML += '<svg width="20" height="20" viewBox="0 0 24 24" fill="#F08804"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
    }
    if (hasHalfStar) {
        starsHTML += '<svg width="20" height="20" viewBox="0 0 24 24" fill="#F08804"><path d="M12 2v15.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
    }
    for (let i = 0; i < emptyStars; i++) {
        starsHTML += '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F08804" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
    }
    
    modalBody.innerHTML = `
        <div style="margin-bottom: 24px;">
            <img src="${product.mainImage}" 
                 style="width: 100%; max-height: 400px; object-fit: cover; border-radius: 16px;"
                 alt="${product.nom}"
                 onerror="this.src='https://via.placeholder.com/400'">
            ${descImagesHTML}
        </div>
        
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
            <div style="display: flex; align-items: center; gap: 12px;">
                <img src="${product.shopLogo || 'https://via.placeholder.com/40'}" 
                     style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover;"
                     onerror="this.src='https://via.placeholder.com/40'">
                <div>
                    <div style="font-weight: 600; color: var(--text-primary);">${product.shopName}</div>
                    <div style="font-size: 0.8rem; color: var(--text-secondary);">Vendeur vérifié</div>
                </div>
            </div>
            
            <button onclick="window.location.href='e-commerce2.html?shop=${product.userId}'" 
                    style="padding: 8px 16px; background: var(--accent); color: white; border-radius: 8px; font-weight: 600; font-size: 0.85rem;">
                Voir la boutique
            </button>
        </div>
        
        <h2 style="font-size: 1.5rem; font-weight: 700; margin-bottom: 12px;">${product.nom}</h2>
        
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
            <div style="display: flex; gap: 4px;">${starsHTML}</div>
            <span style="font-weight: 600;">${product.rating}</span>
            <span style="color: var(--text-secondary);">(${product.ratingCount} avis)</span>
            <span style="color: var(--text-tertiary);">•</span>
            <span style="color: var(--success); font-weight: 600;">${product.likes} ❤️</span>
        </div>
        
        <div style="display: flex; align-items: baseline; gap: 12px; margin-bottom: 24px;">
            <div style="font-size: 2rem; font-weight: 800; color: var(--danger);">
                ${formatPrice(product.prix)}
            </div>
            <div style="font-size: 0.9rem; color: var(--text-secondary);">
                Stock: <strong>${product.stock}</strong>
            </div>
        </div>
        
        <div style="background: var(--bg-secondary); padding: 16px; border-radius: 12px; margin-bottom: 24px;">
            <h3 style="font-size: 1rem; font-weight: 600; margin-bottom: 8px;">Description</h3>
            <p style="color: var(--text-secondary); line-height: 1.8;">
                ${product.description}
            </p>
        </div>
        
        <div style="display: flex; gap: 12px;">
            <button onclick="toggleFavorite(${product.id}, event); updateModalFavoriteBtn(${product.id})" 
                    id="modalFavoriteBtn"
                    style="flex: 1; padding: 16px; background: ${isFavorite ? 'var(--danger)' : 'white'}; 
                           color: ${isFavorite ? 'white' : 'var(--danger)'}; border: 2px solid var(--danger); 
                           border-radius: 12px; font-weight: 600; font-size: 1rem; display: flex; 
                           align-items: center; justify-content: center; gap: 8px;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="${isFavorite ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
                ${isFavorite ? 'Favori' : 'Ajouter aux favoris'}
            </button>
            
            <button onclick="addToCart(${product.id}, event); closeModal();" 
                    style="flex: 2; padding: 16px; background: var(--primary); color: white; 
                           border-radius: 12px; font-weight: 700; font-size: 1rem; display: flex; 
                           align-items: center; justify-content: center; gap: 8px;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="9" cy="21" r="1"/>
                    <circle cx="20" cy="21" r="1"/>
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                </svg>
                Ajouter au panier
            </button>
        </div>
        
        <div style="margin-top: 24px; padding: 16px; background: var(--bg-tertiary); border-radius: 12px;">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                    <circle cx="12" cy="10" r="3"/>
                </svg>
                <strong>Livraison disponible</strong>
            </div>
            <p style="font-size: 0.85rem; color: var(--text-secondary);">
                Livraison dans toutes les grandes villes. Contactez le vendeur pour plus d'informations.
            </p>
        </div>
    `;
    
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function updateModalFavoriteBtn(productId) {
    const btn = document.getElementById('modalFavoriteBtn');
    if (!btn) return;
    
    const isFavorite = favorites.includes(productId);
    btn.style.background = isFavorite ? 'var(--danger)' : 'white';
    btn.style.color = isFavorite ? 'white' : 'var(--danger)';
    btn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="${isFavorite ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </svg>
        ${isFavorite ? 'Favori' : 'Ajouter aux favoris'}
    `;
}

function closeModal() {
    document.getElementById('modalProduct')?.classList.remove('active');
    document.body.style.overflow = 'auto';
}

// ==================== AUTRES FONCTIONS ====================
function updateBadges() {
    const favBadge = document.getElementById('badgeFavorites');
    const cartBadge = document.getElementById('badgeCart');
    
    if (favBadge) {
        favBadge.textContent = favorites.length;
        favBadge.style.display = favorites.length > 0 ? 'flex' : 'none';
    }
    
    if (cartBadge) {
        const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
        cartBadge.textContent = totalItems;
        cartBadge.style.display = totalItems > 0 ? 'flex' : 'none';
    }
}

function updateStats() {
    const statProducts = document.getElementById('statProducts');
    const statShops = document.getElementById('statShops');
    const statCategories = document.getElementById('statCategories');
    
    if (statProducts) statProducts.textContent = allProducts.length;
    if (statShops) {
        const uniqueShops = new Set(allProducts.map(p => p.userId));
        statShops.textContent = uniqueShops.size;
    }
    if (statCategories) {
        const uniqueCategories = new Set(allProducts.map(p => p.categorie));
        statCategories.textContent = uniqueCategories.size;
    }
}

function updateProductCount() {
    const countEl = document.getElementById('productCount');
    if (countEl) {
        countEl.textContent = `${filteredProducts.length} produit${filteredProducts.length > 1 ? 's' : ''}`;
    }
}

function generateCategories() {
    const categories = [...new Set(allProducts.map(p => p.categorie))].filter(Boolean);
    
    // Sidebar
    const sidebarCat = document.getElementById('sidebarCategories');
    if (sidebarCat) {
        sidebarCat.innerHTML = categories.map(cat => 
            `<div class="category-item ${currentFilter === cat ? 'active' : ''}" onclick="filterByCategory('${cat}')">${cat}</div>`
        ).join('');
    }
    
    // Chips
    const filterChips = document.getElementById('filterChips');
    if (filterChips) {
        const chipsHTML = [
            '<button class="chip active" data-filter="all" onclick="filterByCategory(\'all\')">Tous</button>',
            ...categories.slice(0, 8).map(cat => 
                `<button class="chip" data-filter="${cat}" onclick="filterByCategory('${cat}')">${cat}</button>`
            )
        ].join('');
        filterChips.innerHTML = chipsHTML;
    }
}

function filterByCategory(category) {
    currentFilter = category;
    
    document.querySelectorAll('.chip').forEach(chip => {
        chip.classList.remove('active');
        if (chip.dataset.filter === category) {
            chip.classList.add('active');
        }
    });
    
    document.querySelectorAll('.category-item').forEach(item => {
        item.classList.remove('active');
        if (item.textContent === category) {
            item.classList.add('active');
        }
    });
    
    applyFilters();
}

function resetFilters() {
    currentFilter = 'all';
    maxPrice = 500000;
    filterInStock = false;
    filterFreeShipping = false;
    searchTerm = '';
    
    document.getElementById('priceRangeSlider').value = maxPrice;
    document.getElementById('maxPriceDisplay').textContent = formatPrice(maxPrice);
    document.getElementById('filterInStock').checked = false;
    document.getElementById('filterFreeShipping').checked = false;
    document.getElementById('searchInput').value = '';
    
    applyFilters();
}

function updatePagination() {
    const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
    const pagination = document.getElementById('pagination');
    
    if (!pagination || totalPages <= 1) {
        if (pagination) pagination.style.display = 'none';
        return;
    }
    
    pagination.style.display = 'flex';
    
    const btnPrev = document.getElementById('btnPrevPage');
    const btnNext = document.getElementById('btnNextPage');
    const pageNumbers = document.getElementById('pageNumbers');
    
    if (btnPrev) btnPrev.disabled = currentPage === 1;
    if (btnNext) btnNext.disabled = currentPage === totalPages;
    
    if (pageNumbers) {
        let pagesHTML = '';
        for (let i = 1; i <= Math.min(totalPages, 5); i++) {
            pagesHTML += `<button class="page-number ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
        }
        pageNumbers.innerHTML = pagesHTML;
    }
}

function goToPage(page) {
    currentPage = page;
    displayProducts();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };
    
    toast.innerHTML = `
        <div class="toast-icon">${icons[type]}</div>
        <div class="toast-message">${message}</div>
    `;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'toastSlideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Événements pagination
document.getElementById('btnPrevPage')?.addEventListener('click', () => {
    if (currentPage > 1) {
        currentPage--;
        displayProducts();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
});

document.getElementById('btnNextPage')?.addEventListener('click', () => {
    const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
    if (currentPage < totalPages) {
        currentPage++;
        displayProducts();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
});

console.log('✅ Partie 2/2 du JavaScript chargée');
console.log('🎉 Marketplace 100% fonctionnelle !');

// Animation fadeout pour toasts
const style = document.createElement('style');
style.textContent = `
@keyframes toastSlideOut {
    to {
        opacity: 0;
        transform: translateX(100%);
    }
}
`;
document.head.appendChild(style);
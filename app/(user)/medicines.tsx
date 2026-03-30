import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
  Dimensions,
} from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, usePathname } from 'expo-router';
import * as Location from 'expo-location';
import Toast from 'react-native-toast-message';
import { auth, db } from '../firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  query,
  where,
  limit,
  writeBatch,
  increment,
  documentId,
} from 'firebase/firestore';

const { width, height } = Dimensions.get('window');

const DELIVERY_CHARGE = 40;

interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  discount?: number;
  imageUrl?: string;
  description?: string;
  manufacturer?: string;
  composition?: string;
  dosage?: string;
  packSize?: string;
  expiryDate?: string;
  stock?: number;
  rating?: number;
  reviewCount?: number;
  prescriptionRequired?: boolean;
  tags?: string[];
}

interface CartItem {
  productId: string;
  quantity: number;
  price: number;
  name: string;
  image?: string;
  product?: Product;
}

interface UserAddress {
  formatted: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
}

export default function Medicines() {
  const router = useRouter();
  const pathname = usePathname();

  const [userLoggedIn, setUserLoggedIn] = useState(false);
  const [userName, setUserName] = useState('');
  const [userAddress, setUserAddress] = useState<UserAddress>({
    formatted: '',
    street: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [useCurrentLocation, setUseCurrentLocation] = useState(true);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [timeSlots, setTimeSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const toggleLocationMode = () => setUseCurrentLocation(prev => !prev);


  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        setUserLoggedIn(true);
        await fetchUserData(user.uid);
        await fetchCartItems(user.uid);
        await loadSearchHistory(user.uid);
      } else {
        setUserLoggedIn(false);
        setUserName('');
        setCartItems([]);
        setSearchHistory([]);
      }
    });

    fetchProducts();
    generateTimeSlots();
    requestLocationPermission();

    return () => unsubscribe();
  }, []);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        getCurrentLocation();
      }
    } catch (error) {
      console.error("Error requesting location permission:", error);
    }
  };

  const fetchUserData = async (userId: string) => {
    try {
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        setUserName(userData.displayName || userData.firstName || '');
        
        if (userData.address) {
          setUserAddress(userData.address);
        }
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    }
  };

  const loadSearchHistory = async (userId: string) => {
    try {
      const searchHistoryRef = collection(db, 'users', userId, 'searchHistory');
      const searchHistorySnapshot = await getDocs(query(searchHistoryRef, limit(5)));
      
      const searches = searchHistorySnapshot.docs.map(doc => doc.data().query);
      setSearchHistory(searches);
    } catch (error) {
      console.error("Error loading search history:", error);
    }
  };

  const saveSearchToHistory = async (searchTerm: string) => {
    if (!auth.currentUser || !searchTerm.trim()) return;
    
    try {
      const userId = auth.currentUser.uid;
      const searchHistoryRef = collection(db, 'users', userId, 'searchHistory');
      
      const existingQuery = query(searchHistoryRef, where('query', '==', searchTerm.trim()));
      const existingDocs = await getDocs(existingQuery);
      
      if (existingDocs.empty) {
        await addDoc(searchHistoryRef, {
          query: searchTerm.trim(),
          timestamp: new Date()
        });
      } else {
        const docId = existingDocs.docs[0].id;
        await updateDoc(doc(searchHistoryRef, docId), {
          timestamp: new Date()
        });
      }
      
      loadSearchHistory(userId);
    } catch (error) {
      console.error("Error saving search history:", error);
    }
  };

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const productsQuery = collection(db, 'products');
      const querySnapshot = await getDocs(productsQuery);
      const products = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Product[];
      
      setAllProducts(products);
      setFilteredProducts(products);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching products:", error);
      setLoading(false);
    }
  };

  // Enhanced search functionality
  useEffect(() => {
    if (!allProducts || allProducts.length === 0) return;
    
    let results = [...allProducts];
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase().trim();
      results = allProducts.filter(product => 
        (product.name && product.name.toLowerCase().includes(query)) ||
        (product.description && product.description.toLowerCase().includes(query)) ||
        (product.manufacturer && product.manufacturer.toLowerCase().includes(query)) ||
        (product.composition && product.composition.toLowerCase().includes(query)) ||
        (product.tags && Array.isArray(product.tags) && product.tags.some(tag => tag.toLowerCase().includes(query)))
      );
    }
    
    setFilteredProducts(results);
  }, [searchQuery, allProducts]);

  const handleSearch = () => {
    if (searchQuery.trim()) {
      saveSearchToHistory(searchQuery);
      setIsSearchModalOpen(false);
    }
  };

  const selectSearchTerm = (term: string) => {
    setSearchQuery(term);
    setIsSearchModalOpen(false);
    if (term.trim()) {
      saveSearchToHistory(term);
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
  };

  const generateTimeSlots = () => {
    const slots = [];
    const now = new Date();
    let hour = now.getHours();
    
    if (now.getMinutes() > 45) hour += 1;
    
    for (let i = 0; i < 8; i++) {
      const slotHour = (hour + i) % 24;
      const ampm = slotHour >= 12 ? 'PM' : 'AM';
      const displayHour = slotHour > 12 ? slotHour - 12 : slotHour === 0 ? 12 : slotHour;
      slots.push(`${displayHour}:00 ${ampm} - ${displayHour}:30 ${ampm}`);
      slots.push(`${displayHour}:30 ${ampm} - ${displayHour + (displayHour === 12 ? 1 : 1) % 12}:00 ${ampm}`);
    }
    
    setTimeSlots(slots);
    setSelectedSlot(slots[0]);
  };

  const handleAddressChange = (name: string, value: string) => {
    setUserAddress(prev => ({
      ...prev,
      [name]: value,
      formatted: name === 'formatted' ? value : `${prev.street || ''}, ${prev.city || ''}, ${prev.state || ''}, ${prev.pincode || ''}`.replace(/^,\s*|,\s*$/g, '').replace(/,\s*,/g, ',')
    }));
  };

  const saveAddress = async () => {
    if (auth.currentUser) {
      try {
        const userRef = doc(db, 'users', auth.currentUser.uid);
        await updateDoc(userRef, {
          address: userAddress
        });
        setIsEditingAddress(false);
        Toast.show({
          type: 'success',
          text1: 'Address saved successfully!'
        });
      } catch (error) {
        console.error("Error updating address:", error);
        Toast.show({
          type: 'error',
          text1: 'Failed to save address'
        });
      }
    } else {
      Toast.show({
        type: 'info',
        text1: 'Please login to save your address'
      });
      router.push('/(auth)/login');
    }
  };

  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Toast.show({
          type: 'error',
          text1: 'Location permission denied'
        });
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${location.coords.latitude}&lon=${location.coords.longitude}`
        );
        const data = await response.json();
        
        if (data.address) {
          const newAddress = {
            formatted: data.display_name,
            street: `${data.address.road || ''} ${data.address.house_number || ''}`.trim(),
            city: data.address.city || data.address.town || data.address.village || '',
            state: data.address.state || '',
            pincode: data.address.postcode || '',
          };
          
          setUserAddress(newAddress);
          
          if (auth.currentUser) {
            const userRef = doc(db, 'users', auth.currentUser.uid);
            await updateDoc(userRef, { address: newAddress });
            Toast.show({
              type: 'success',
              text1: 'Location updated successfully'
            });
          }
        }
      } catch (error) {
        console.error("Error fetching location data:", error);
        Toast.show({
          type: 'error',
          text1: 'Failed to get your location'
        });
      }
    } catch (error) {
      console.error("Geolocation error:", error);
      Toast.show({
        type: 'error',
        text1: 'Could not access your location'
      });
    }
  };

  const fetchCartItems = async (userId: string) => {
    try {
      const cartRef = doc(db, "carts", userId);
      const cartSnap = await getDoc(cartRef);
      
      if (!cartSnap.exists()) {
        await setDoc(cartRef, {
          items: [],
          createdAt: new Date(),
          updatedAt: new Date(),
          total: 0
        });
        setCartItems([]);
        return [];
      }

      const cartData = cartSnap.data();
      const items = cartData.items || [];
      
      const validItems = items.filter(item => 
        item && item.productId && typeof item.quantity === 'number'
      );

      if (validItems.length === 0) {
        setCartItems([]);
        return [];
      }

      const productIds = validItems.map(item => item.productId);
      const mergedItems = [];
      
      for (let i = 0; i < productIds.length; i += 10) {
        const batchIds = productIds.slice(i, i + 10);
        
        if (batchIds.length > 0) {
          const productsQuery = query(
            collection(db, "products"),
            where(documentId(), "in", batchIds)
          );
          
          const productsSnap = await getDocs(productsQuery);
          const productsMap: Record<string, Product> = {};
          
          productsSnap.forEach(doc => {
            productsMap[doc.id] = {
              id: doc.id,
              ...doc.data()
            } as Product;
          });
          
          validItems
            .filter(item => batchIds.includes(item.productId))
            .forEach(item => {
              mergedItems.push({
                ...item,
                product: productsMap[item.productId] || {
                  id: item.productId,
                  name: "Product not found",
                  price: 0,
                  imageUrl: "/placeholder.jpg",
                  description: ""
                }
              });
            });
        }
      }
      
      setCartItems(mergedItems);
      return mergedItems;
      
    } catch (error) {
      console.error("Error fetching cart items:", error);
      Toast.show({
        type: 'error',
        text1: 'Failed to load cart items'
      });
      setCartItems([]);
      return [];
    }
  };

  const handleAddToCart = async (product: Product) => {
    try {
      if (!product || !product.id) {
        Toast.show({
          type: 'error',
          text1: 'Invalid product'
        });
        return false;
      }

      if (!auth.currentUser) {
        Toast.show({
          type: 'info',
          text1: 'Please log in to add items to cart'
        });
        router.push('/(auth)/login');
        return false;
      }

      const userId = auth.currentUser.uid;
      const cartRef = doc(db, "carts", userId);
      const cartSnap = await getDoc(cartRef);
      
      let items = [];
      if (cartSnap.exists()) {
        items = [...(cartSnap.data().items || [])];
      } else {
        await setDoc(cartRef, {
          items: [],
          createdAt: new Date(),
          updatedAt: new Date(),
          total: 0
        });
      }

      const safeProduct = {
        productId: product.id,
        quantity: 1,
        price: Number(product.price) || 0,
        name: String(product.name) || "Unnamed Product",
        image: product.imageUrl || ""
      };

      const existingIndex = items.findIndex(item => 
        item && item.productId === product.id
      );

      if (existingIndex >= 0) {
        items[existingIndex].quantity += 1;
        Toast.show({
          type: 'success',
          text1: `Added another ${product.name} to cart`
        });
      } else {
        items.push(safeProduct);
        Toast.show({
          type: 'success',
          text1: `${product.name} added to cart`
        });
      }

      const total = items.reduce((sum, item) => {
        return sum + ((item.price || 0) * (item.quantity || 0));
      }, 0);

      await updateDoc(cartRef, {
        items: items.filter(item => item),
        updatedAt: new Date(),
        total: total
      });

      await fetchCartItems(userId);
      return true;
    } catch (error) {
      console.error("Error adding to cart:", error);
      Toast.show({
        type: 'error',
        text1: 'Failed to add item to cart'
      });
      return false;
    }
  };

  const handleQuantityChange = async (productId: string, change: number) => {
    if (!auth.currentUser) return;
    
    try {
      const userId = auth.currentUser.uid;
      const cartRef = doc(db, 'carts', userId);
      const cartSnap = await getDoc(cartRef);
      
      if (!cartSnap.exists()) return;
      
      const cartData = cartSnap.data();
      const items = [...(cartData.items || [])];
      const itemIndex = items.findIndex(item => 
        item && item.productId === productId
      );
      
      if (itemIndex === -1) return;
      
      const updatedItems = [...items];
      const currentItem = updatedItems[itemIndex];
      const newQuantity = (currentItem.quantity || 0) + change;
      
      if (newQuantity <= 0) {
        updatedItems.splice(itemIndex, 1);
        Toast.show({
          type: 'info',
          text1: `Removed ${currentItem.name || 'item'} from cart`
        });
      } else {
        updatedItems[itemIndex] = {
          ...currentItem,
          quantity: newQuantity
        };
      }
      
      const total = updatedItems.reduce((sum, item) => {
        return sum + ((item.price || 0) * (item.quantity || 0));
      }, 0);
      
      await updateDoc(cartRef, {
        items: updatedItems.filter(item => item),
        updatedAt: new Date(),
        total: total
      });
      
      await fetchCartItems(userId);
      
    } catch (error) {
      console.error("Error updating quantity:", error);
      Toast.show({
        type: 'error',
        text1: 'Failed to update quantity'
      });
    }
  };

  const removeFromCart = async (productId: string) => {
    if (!auth.currentUser) return;
    
    try {
      const userId = auth.currentUser.uid;
      const cartRef = doc(db, 'carts', userId);
      const cartSnap = await getDoc(cartRef);
      
      if (!cartSnap.exists()) return;
      
      const cartData = cartSnap.data();
      const items = [...(cartData.items || [])];
      const itemToRemove = items.find(item => item.productId === productId);
      const itemName = itemToRemove ? itemToRemove.name : 'Item';
      
      const updatedItems = items.filter(item => item.productId !== productId);
      
      const total = updatedItems.reduce((sum, item) => {
        return sum + ((item.price || 0) * (item.quantity || 0));
      }, 0);
      
      await updateDoc(cartRef, {
        items: updatedItems,
        updatedAt: new Date(),
        total: total
      });
      
      Toast.show({
        type: 'success',
        text1: `${itemName} removed from cart`
      });
      
      await fetchCartItems(userId);
      
    } catch (error) {
      console.error("Error removing item from cart:", error);
      Toast.show({
        type: 'error',
        text1: 'Failed to remove item from cart'
      });
    }
  };

  const removeAllFromCart = async () => {
    if (!auth.currentUser) return;
    
    try {
      const userId = auth.currentUser.uid;
      await setDoc(doc(db, 'carts', userId), {
        items: [],
        updatedAt: new Date(),
        total: 0
      });
      
      setCartItems([]);
      Toast.show({
        type: 'success',
        text1: 'Cart cleared'
      });
    } catch (error) {
      console.error("Error clearing cart:", error);
      Toast.show({
        type: 'error',
        text1: 'Failed to clear cart'
      });
    }
  };

  const getTotalCartItems = () => {
    return cartItems.reduce((total, item) => total + (item.quantity || 0), 0);
  };

  const getSubtotal = () => {
    return cartItems.reduce((total, item) => {
      return total + ((item.product?.price || 0) * (item.quantity || 0));
    }, 0);
  };

  const getTotalCartPrice = () => {
    const subtotal = getSubtotal();
    return subtotal + DELIVERY_CHARGE;
  };

  const openProductModal = (product: Product) => {
    setSelectedProduct(product);
    setIsProductModalOpen(true);
  };

  // Razorpay Payment Integration
  const initializeRazorpayPayment = async (orderId: string, amount: number) => {
    return new Promise((resolve, reject) => {
      const options = {
        key: "rzp_test_9278937297397932797", // Test key from API
        amount: amount * 100, // Amount in paise
        currency: "INR",
        name: "MediCare Pharmacy",
        description: "Medicine Purchase",
        image: "https://your-app-logo-url.com/logo.png",
        order_id: orderId,
        handler: function (response: any) {
          // Payment successful
          resolve(response);
        },
        prefill: {
          name: userName || "Customer",
          email: auth.currentUser?.email || "",
          contact: "",
        },
        notes: {
          address: userAddress.formatted,
        },
        theme: {
          color: "#6366F1",
        },
        modal: {
          ondismiss: function () {
            reject(new Error("Payment cancelled"));
          },
        },
      };
      
      const razorpay = new window.Razorpay(options);
      razorpay.open();
    });
  };

  const handleCheckout = async () => {
    if (cartItems.length === 0) {
      Toast.show({
        type: 'warning',
        text1: 'Your cart is empty'
      });
      return;
    }
    
    if (!userAddress.formatted) {
      Toast.show({
        type: 'warning',
        text1: 'Please set your delivery address first'
      });
      setIsEditingAddress(true);
      return;
    }
    
    if (!selectedSlot) {
      Toast.show({
        type: 'warning',
        text1: 'Please select a delivery time slot'
      });
      return;
    }
    
    if (!auth.currentUser) {
      Toast.show({
        type: 'info',
        text1: 'Please log in to checkout'
      });
      router.push('/(auth)/login');
      return;
    }
    
    setIsProcessingPayment(true);
    
    try {
      const userId = auth.currentUser.uid;
      const subtotal = getSubtotal();
      const total = getTotalCartPrice();
      
      // Create a unique order ID
      const orderId = `ORD_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Initialize Razorpay payment
      try {
        // Create order in your backend (you'll need a cloud function for this)
        // For demo, we're using the test key directly
        const paymentResponse = await initializeRazorpayPayment(orderId, total);
        
        // Payment successful - create order in Firestore
        const batch = writeBatch(db);
        
        const orderData = {
          orderId,
          userId,
          userEmail: auth.currentUser.email,
          userName: auth.currentUser.displayName || userName || 'Customer',
          items: cartItems.map(item => ({
            productId: item.productId,
            name: item.product?.name,
            quantity: item.quantity,
            price: item.product?.price,
            imageUrl: item.product?.imageUrl
          })),
          subtotal,
          deliveryCharge: DELIVERY_CHARGE,
          total,
          status: 'confirmed',
          address: userAddress,
          deliverySlot: selectedSlot,
          createdAt: new Date(),
          updatedAt: new Date(),
          paymentMethod: 'razorpay',
          paymentStatus: 'paid',
          paymentId: (paymentResponse as any).razorpay_payment_id,
          notes: orderNotes
        };
        
        // Add to orders collection
        const orderRef = doc(collection(db, 'orders'), orderId);
        batch.set(orderRef, orderData);
        
        // Add to user's orders subcollection
        const userOrderRef = doc(collection(db, 'users', userId, 'orders'), orderId);
        batch.set(userOrderRef, orderData);
        
        // Update product stock
        for (const item of cartItems) {
          if (item.productId) {
            const productRef = doc(db, 'products', item.productId);
            batch.update(productRef, {
              stock: increment(-item.quantity),
              purchaseCount: increment(item.quantity),
              updatedAt: new Date()
            });
          }
        }
        
        // Clear the user's cart
        const cartRef = doc(db, 'carts', userId);
        batch.set(cartRef, {
          items: [],
          updatedAt: new Date(),
          total: 0
        });
        
        await batch.commit();
        
        setCartItems([]);
        setIsCartOpen(false);
        
        Toast.show({
          type: 'success',
          text1: 'Order placed successfully!',
          text2: `Order #${orderId.slice(0, 8)}`
        });
        
        router.push('/(user)/orders');
        
      } catch (paymentError) {
        console.error("Payment error:", paymentError);
        Toast.show({
          type: 'error',
          text1: 'Payment failed',
          text2: 'Please try again'
        });
      }
      
    } catch (error) {
      console.error("Error placing order:", error);
      Toast.show({
        type: 'error',
        text1: 'Failed to place your order',
        text2: 'Please try again later'
      });
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Product Detail Modal
  const renderProductModal = () => {
    if (!selectedProduct) return null;
    
    return (
      <Modal
        animationType="slide"
        transparent={true}
        visible={isProductModalOpen}
        onRequestClose={() => setIsProductModalOpen(false)}
      >
        <View style={styles.productModalContainer}>
          <TouchableOpacity 
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setIsProductModalOpen(false)}
          />
          
          <View style={styles.productModalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Product Image */}
              <View style={styles.productModalImageContainer}>
                <Image 
                  source={{ uri: selectedProduct.imageUrl || 'https://via.placeholder.com/300' }}
                  style={styles.productModalImage}
                />
                <TouchableOpacity 
                  style={styles.productModalCloseButton}
                  onPress={() => setIsProductModalOpen(false)}
                >
                  <Ionicons name="close" size={24} color="#1F2937" />
                </TouchableOpacity>
              </View>
              
              {/* Product Info */}
              <View style={styles.productModalInfo}>
                <Text style={styles.productModalName}>{selectedProduct.name}</Text>
                
                <View style={styles.productModalRating}>
                  <View style={styles.ratingBadge}>
                    <Ionicons name="star" size={14} color="#F59E0B" />
                    <Text style={styles.ratingText}>{selectedProduct.rating || 4.5}</Text>
                  </View>
                  <Text style={styles.reviewCount}>({selectedProduct.reviewCount || 128} reviews)</Text>
                </View>
                
                <Text style={styles.productModalPrice}>₹{selectedProduct.price}</Text>
                
                {selectedProduct.originalPrice && selectedProduct.discount && (
                  <View style={styles.discountBadge}>
                    <Text style={styles.discountText}>{selectedProduct.discount}% OFF</Text>
                    <Text style={styles.originalPrice}>₹{selectedProduct.originalPrice}</Text>
                  </View>
                )}
                
                {selectedProduct.prescriptionRequired && (
                  <View style={styles.prescriptionBadge}>
                    <Ionicons name="document-text" size={16} color="#DC2626" />
                    <Text style={styles.prescriptionText}>Prescription Required</Text>
                  </View>
                )}
                
                {/* Manufacturer Info */}
                {selectedProduct.manufacturer && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Manufacturer:</Text>
                    <Text style={styles.infoValue}>{selectedProduct.manufacturer}</Text>
                  </View>
                )}
                
                {/* Composition */}
                {selectedProduct.composition && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Composition:</Text>
                    <Text style={styles.infoValue}>{selectedProduct.composition}</Text>
                  </View>
                )}
                
                {/* Dosage */}
                {selectedProduct.dosage && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Dosage:</Text>
                    <Text style={styles.infoValue}>{selectedProduct.dosage}</Text>
                  </View>
                )}
                
                {/* Pack Size */}
                {selectedProduct.packSize && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Pack Size:</Text>
                    <Text style={styles.infoValue}>{selectedProduct.packSize}</Text>
                  </View>
                )}
                
                {/* Expiry Date */}
                {selectedProduct.expiryDate && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Expiry Date:</Text>
                    <Text style={styles.infoValue}>{selectedProduct.expiryDate}</Text>
                  </View>
                )}
                
                {/* Stock Status */}
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Availability:</Text>
                  <Text style={[styles.infoValue, (selectedProduct.stock || 0) > 0 ? styles.inStock : styles.outOfStock]}>
                    {(selectedProduct.stock || 0) > 0 ? `In Stock (${selectedProduct.stock} units)` : 'Out of Stock'}
                  </Text>
                </View>
                
                {/* Description */}
                <Text style={styles.descriptionTitle}>Description</Text>
                <Text style={styles.descriptionText}>{selectedProduct.description}</Text>
                
                {/* Add to Cart Button */}
                <TouchableOpacity 
                  style={[styles.addToCartButton, (selectedProduct.stock || 0) === 0 && styles.disabledButton]}
                  onPress={() => {
                    handleAddToCart(selectedProduct);
                    setIsProductModalOpen(false);
                  }}
                  disabled={(selectedProduct.stock || 0) === 0}
                >
                  <Text style={styles.addToCartButtonText}>
                    {(selectedProduct.stock || 0) > 0 ? 'Add to Cart' : 'Out of Stock'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  // Cart Modal
  const renderCartModal = () => {
    const subtotal = getSubtotal();
    const total = getTotalCartPrice();
    
    return (
      <Modal
        animationType="slide"
        transparent={true}
        visible={isCartOpen}
        onRequestClose={() => setIsCartOpen(false)}
      >
        <SafeAreaView style={styles.cartModalContainer}>
          <View style={styles.cartHeader}>
            <TouchableOpacity onPress={() => setIsCartOpen(false)}>
              <Ionicons name="arrow-back" size={24} color="#000" />
            </TouchableOpacity>
            <Text style={styles.cartTitle}>Your Cart ({getTotalCartItems()})</Text>
            <TouchableOpacity onPress={removeAllFromCart}>
              <Text style={styles.clearCartText}>Clear</Text>
            </TouchableOpacity>
          </View>
          
          {cartItems.length === 0 ? (
            <View style={styles.emptyCartContainer}>
              <Text style={styles.emptyCartText}>Your cart is empty</Text>
              <TouchableOpacity 
                style={styles.startShoppingButton}
                onPress={() => setIsCartOpen(false)}
              >
                <Text style={styles.startShoppingButtonText}>Start Shopping</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.cartContent}>
              <ScrollView style={styles.cartItemsContainer}>
                {cartItems.map((item) => (
                  <View key={item.productId} style={styles.cartItem}>
                    <Image 
                      source={{ uri: item.product?.imageUrl || 'https://via.placeholder.com/100' }}
                      style={styles.cartItemImage}
                    />
                    <View style={styles.cartItemDetails}>
                      <Text style={styles.cartItemName} numberOfLines={2}>
                        {item.product?.name || 'Product'}
                      </Text>
                      <Text style={styles.cartItemPrice}>₹{item.product?.price || 0}</Text>
                    </View>
                    <View style={styles.quantityControl}>
                      <TouchableOpacity 
                        style={styles.quantityButton}
                        onPress={() => handleQuantityChange(item.productId, -1)}
                      >
                        <Text style={styles.quantityButtonText}>-</Text>
                      </TouchableOpacity>
                      <Text style={styles.quantityText}>{item.quantity}</Text>
                      <TouchableOpacity 
                        style={styles.quantityButton}
                        onPress={() => handleQuantityChange(item.productId, 1)}
                      >
                        <Text style={styles.quantityButtonText}>+</Text>
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity 
                      style={styles.removeItemButton}
                      onPress={() => removeFromCart(item.productId)}
                    >
                      <Ionicons name="trash-outline" size={20} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                ))}
                
                <View style={styles.orderNotesContainer}>
                  <Text style={styles.orderNotesLabel}>Add Order Notes:</Text>
                  <TextInput 
                    style={styles.orderNotesInput}
                    placeholder="Special instructions for delivery"
                    value={orderNotes}
                    onChangeText={setOrderNotes}
                    multiline
                  />
                </View>
                
                <View style={styles.deliveryTimeContainer}>
                  <Text style={styles.deliveryTimeLabel}>Select Delivery Time:</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {timeSlots.map((slot, index) => (
                      <TouchableOpacity 
                        key={index}
                        style={[
                          styles.timeSlotButton,
                          selectedSlot === slot && styles.selectedTimeSlotButton
                        ]}
                        onPress={() => setSelectedSlot(slot)}
                      >
                        <Text style={[
                          styles.timeSlotText,
                          selectedSlot === slot && styles.selectedTimeSlotText
                        ]}>
                          {slot}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              </ScrollView>
              
              <View style={styles.cartSummary}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Subtotal:</Text>
                  <Text style={styles.summaryValue}>₹{subtotal.toFixed(2)}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Delivery Charge:</Text>
                  <Text style={styles.summaryValue}>₹{DELIVERY_CHARGE.toFixed(2)}</Text>
                </View>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total:</Text>
                  <Text style={styles.totalValue}>₹{total.toFixed(2)}</Text>
                </View>
                
                <TouchableOpacity 
                  style={[styles.checkoutButton, isProcessingPayment && styles.disabledButton]}
                  onPress={handleCheckout}
                  disabled={isProcessingPayment}
                >
                  {isProcessingPayment ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.checkoutButtonText}>Pay ₹{total.toFixed(2)}</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </SafeAreaView>
      </Modal>
    );
  };

  // Search Modal
  const renderSearchModal = () => {
    return (
      <Modal
        visible={isSearchModalOpen}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsSearchModalOpen(false)}
      >
        <View style={styles.searchModalContainer}>
          <TouchableOpacity 
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setIsSearchModalOpen(false)}
          />
          
          <View style={styles.searchModalContent}>
            <View style={styles.searchHeader}>
              <View style={styles.searchInputContainer}>
                <Ionicons name="search" size={20} color="#6B7280" />
                <TextInput 
                  style={styles.searchInput}
                  placeholder="Search for medicines, vitamins..."
                  placeholderTextColor="#9CA3AF"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoFocus
                  returnKeyType="search"
                  onSubmitEditing={handleSearch}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={clearSearch}>
                    <Ionicons name="close-circle" size={18} color="#9CA3AF" />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity onPress={() => setIsSearchModalOpen(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.searchContent}>
              {searchQuery.trim() !== '' && (
                <TouchableOpacity 
                  style={styles.searchActionButton}
                  onPress={handleSearch}
                >
                  <Ionicons name="search" size={16} color="#059669" />
                  <Text style={styles.searchActionButtonText}>
                    Search for "{searchQuery}"
                  </Text>
                </TouchableOpacity>
              )}
              
              {searchHistory.length > 0 && searchQuery.trim() === '' && (
                <View style={styles.searchSection}>
                  <Text style={styles.searchSectionTitle}>Recent Searches</Text>
                  {searchHistory.map((term, index) => (
                    <TouchableOpacity 
                      key={index}
                      style={styles.recentSearchItem}
                      onPress={() => selectSearchTerm(term)}
                    >
                      <Ionicons name="time-outline" size={16} color="#6B7280" />
                      <Text style={styles.recentSearchText}>{term}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              
              <View style={styles.searchSection}>
                <Text style={styles.searchSectionTitle}>Popular Searches</Text>
                <View style={styles.popularTags}>
                  {['Paracetamol', 'Vitamin C', 'Cough Syrup', 'Pain Relief', 'Antibiotics', 'First Aid'].map((term, index) => (
                    <TouchableOpacity 
                      key={index}
                      style={styles.popularTag}
                      onPress={() => selectSearchTerm(term)}
                    >
                      <Text style={styles.popularTagText}>{term}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.locationContainer}>
            <Ionicons name="location-sharp" size={20} color="#6366F1" />
            <TouchableOpacity onPress={() => setIsEditingAddress(true)}>
              <Text style={styles.locationText} numberOfLines={1}>
                {userAddress.formatted 
                  ? userAddress.formatted.substring(0, 25) + (userAddress.formatted.length > 25 ? '...' : '') 
                  : 'Set your location'}
              </Text>
              <Text style={styles.deliveryTimeText}>Delivery in 30-45 min</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.headerActions}>
            <TouchableOpacity 
              style={styles.ordersButton}
              onPress={() => router.push('/(user)/orders')}
            >
              <Ionicons name="document-text-outline" size={22} color="#6366F1" />
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.cartButton}
              onPress={() => setIsCartOpen(true)}
            >
              <Ionicons name="cart-outline" size={24} color="#333" />
              {cartItems.length > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{getTotalCartItems()}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
        
        {/* Search Bar */}
        <TouchableOpacity
          style={styles.searchBar}
          onPress={() => setIsSearchModalOpen(true)}
        >
          <Ionicons name="search" size={20} color="#777" />
          <Text style={styles.searchPlaceholder}>
            Search for medicines, vitamins, health products...
          </Text>
        </TouchableOpacity>
        
        {/* Banner */}
        <View style={styles.bannerContainer}>
          <Image
            source={{uri: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=1930'}}
            style={styles.bannerImage}
          />
        </View>
        
        {/* Main Content */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => fetchProducts()}
              colors={["#6366F1"]}
            />
          }
        >
          {/* Welcome Header */}
          <View style={styles.welcomeContainer}>
            <Text style={styles.welcomeTitle}>Welcome to MediCare</Text>
            <Text style={styles.welcomeSubtitle}>Your trusted online pharmacy</Text>
          </View>
          
          {/* Products Grid */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {searchQuery ? `Results for "${searchQuery}"` : 'All Medicines'}
            </Text>
          </View>
          
          {loading ? (
            <ActivityIndicator size="large" color="#6366F1" style={styles.loader} />
          ) : filteredProducts.length > 0 ? (
            <View style={styles.productsGrid}>
              {filteredProducts.map((item) => (
                <TouchableOpacity 
                  key={item.id}
                  style={styles.productCard}
                  onPress={() => openProductModal(item)}
                >
                  <View style={styles.productImageContainer}>
                    <Image
                      source={{uri: item.imageUrl || 'https://via.placeholder.com/150'}}
                      style={styles.productImage}
                    />
                    {item.prescriptionRequired && (
                      <View style={styles.prescriptionTag}>
                        <Text style={styles.prescriptionTagText}>Rx</Text>
                      </View>
                    )}
                  </View>
                  
                  <View style={styles.productInfo}>
                    <Text style={styles.productName} numberOfLines={2}>{item.name}</Text>
                    <Text style={styles.productPrice}>₹{item.price}</Text>
                    <Text style={styles.productManufacturer} numberOfLines={1}>
                      {item.manufacturer || 'Generic'}
                    </Text>
                    
                    <TouchableOpacity 
                      style={styles.addButton}
                      onPress={() => handleAddToCart(item)}
                    >
                      <Text style={styles.addButtonText}>Add to Cart</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={styles.noResultsContainer}>
              <Text style={styles.noResultsText}>No products found</Text>
              <TouchableOpacity onPress={() => {
                setSearchQuery('');
                fetchProducts();
              }}>
                <Text style={styles.resetSearchButton}>Reset Search</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
        
        {/* Address Modal */}
        <Modal
          visible={isEditingAddress}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setIsEditingAddress(false)}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Delivery Address</Text>
                <TouchableOpacity onPress={() => setIsEditingAddress(false)}>
                  <Ionicons name="close" size={24} color="#000" />
                </TouchableOpacity>
              </View>
              
              <View style={styles.locationToggle}>
                <TouchableOpacity 
                  style={[styles.locationToggleButton, useCurrentLocation && styles.activeLocationToggle]}
                  onPress={() => useCurrentLocation ? getCurrentLocation() : toggleLocationMode()}
                >
                  <Ionicons name="locate" size={18} color={useCurrentLocation ? "#FFF" : "#777"} />
                  <Text style={[styles.locationToggleText, useCurrentLocation && styles.activeLocationToggleText]}>
                    Use Current Location
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[styles.locationToggleButton, !useCurrentLocation && styles.activeLocationToggle]}
                  onPress={() => !useCurrentLocation ? null : toggleLocationMode()}
                >
                  <Ionicons name="create-outline" size={18} color={!useCurrentLocation ? "#FFF" : "#777"} />
                  <Text style={[styles.locationToggleText, !useCurrentLocation && styles.activeLocationToggleText]}>
                    Enter Manually
                  </Text>
                </TouchableOpacity>
              </View>
              
              {!useCurrentLocation ? (
                <View style={styles.addressForm}>
                  <TextInput 
                    style={styles.addressInput}
                    placeholder="Street Address"
                    value={userAddress.street}
                    onChangeText={(text) => handleAddressChange('street', text)}
                  />
                  <TextInput 
                    style={styles.addressInput}
                    placeholder="City"
                    value={userAddress.city}
                    onChangeText={(text) => handleAddressChange('city', text)}
                  />
                  <View style={styles.addressRowInputs}>
                    <TextInput 
                      style={[styles.addressInput, styles.addressSmallInput]}
                      placeholder="State"
                      value={userAddress.state}
                      onChangeText={(text) => handleAddressChange('state', text)}
                    />
                    <TextInput 
                      style={[styles.addressInput, styles.addressSmallInput]}
                      placeholder="Pincode"
                      value={userAddress.pincode}
                      onChangeText={(text) => handleAddressChange('pincode', text)}
                      keyboardType="numeric"
                    />
                  </View>
                </View>
              ) : (
                <View style={styles.currentLocationContainer}>
                  <Text style={styles.currentAddressText}>{userAddress.formatted}</Text>
                  <TouchableOpacity 
                    style={styles.refreshLocationButton}
                    onPress={getCurrentLocation}
                  >
                    <Ionicons name="refresh" size={18} color="#6366F1" />
                    <Text style={styles.refreshLocationText}>Refresh Location</Text>
                  </TouchableOpacity>
                </View>
              )}
              
              <TouchableOpacity 
                style={styles.saveAddressButton}
                onPress={saveAddress}
              >
                <Text style={styles.saveAddressButtonText}>Save Address</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
        
        {/* Product Modal */}
        {renderProductModal()}
        
        {/* Search Modal */}
        {renderSearchModal()}
        
        {/* Cart Modal */}
        {renderCartModal()}

        {/* Bottom Navigation */}
        <View style={styles.bottomNav}>
          <TouchableOpacity
            style={[styles.navItem, pathname === '/' && styles.activeNavItem]}
            onPress={() => router.push('/')}
          >
            <Ionicons name="home" size={24} color={pathname === '/' ? '#6366F1' : '#777'} />
            <Text style={[styles.navText, pathname === '/' && styles.activeNavText]}>Home</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navItem, pathname === '/categories' && styles.activeNavItem]}
            onPress={() => router.push('/categories')}
          >
            <Ionicons name="grid-outline" size={24} color={pathname === '/categories' ? '#6366F1' : '#777'} />
            <Text style={[styles.navText, pathname === '/categories' && styles.activeNavText]}>Categories</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navItem, pathname === '/orders' && styles.activeNavItem]}
            onPress={() => router.push('/orders')}
          >
            <Ionicons name="receipt-outline" size={24} color={pathname === '/orders' ? '#6366F1' : '#777'} />
            <Text style={[styles.navText, pathname === '/orders' && styles.activeNavText]}>Orders</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navItem, pathname === '/account' && styles.activeNavItem]}
            onPress={() => router.push('/account')}
          >
            <Ionicons name="person-outline" size={24} color={pathname === '/account' ? '#6366F1' : '#777'} />
            <Text style={[styles.navText, pathname === '/account' && styles.activeNavText]}>Account</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  locationText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
    color: '#1F2937',
  },
  deliveryTimeText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ordersButton: {
    padding: 8,
    marginRight: 12,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  cartButton: {
    padding: 8,
    position: 'relative',
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  cartBadge: {
    position: 'absolute',
    right: -4,
    top: -4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    width: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  cartBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    margin: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  searchPlaceholder: {
    marginLeft: 12,
    color: '#9CA3AF',
    fontSize: 14,
  },
  bannerContainer: {
    paddingHorizontal: 16,
    marginVertical: 8,
  },
  bannerImage: {
    width: '100%',
    height: 160,
    borderRadius: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginHorizontal: 16,
    marginVertical: 16,
    color: '#1F2937',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  welcomeContainer: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginHorizontal: 16,
    marginVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 8,
  },
  welcomeSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  productCard: {
    width: (width - 48) / 2,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  productImageContainer: {
    position: 'relative',
    height: 150,
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  prescriptionTag: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#EF4444',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  prescriptionTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  productInfo: {
    padding: 12,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
    lineHeight: 18,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#6366F1',
    marginBottom: 4,
  },
  productManufacturer: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 8,
  },
  addButton: {
    backgroundColor: '#6366F1',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  loader: {
    marginVertical: 32,
  },
  noResultsContainer: {
    alignItems: 'center',
    padding: 32,
  },
  noResultsText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#6B7280',
    marginBottom: 12,
  },
  resetSearchButton: {
    color: '#6366F1',
    fontSize: 14,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  locationToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  locationToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    padding: 12,
    borderRadius: 12,
    flex: 1,
    marginHorizontal: 6,
    justifyContent: 'center',
  },
  activeLocationToggle: {
    backgroundColor: '#6366F1',
  },
  locationToggleText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#6B7280',
  },
  activeLocationToggleText: {
    color: '#FFFFFF',
  },
  addressForm: {
    marginBottom: 20,
  },
  addressInput: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  addressRowInputs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  addressSmallInput: {
    flex: 1,
    marginHorizontal: 6,
  },
  currentLocationContainer: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  currentAddressText: {
    fontSize: 14,
    color: '#1F2937',
    marginBottom: 12,
  },
  refreshLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  refreshLocationText: {
    color: '#6366F1',
    marginLeft: 8,
    fontSize: 14,
  },
  saveAddressButton: {
    backgroundColor: '#6366F1',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  saveAddressButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  productModalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  productModalContent: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
  },
  productModalImageContainer: {
    position: 'relative',
  },
  productModalImage: {
    width: '100%',
    height: 300,
  },
  productModalCloseButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 20,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productModalInfo: {
    padding: 20,
  },
  productModalName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 8,
  },
  productModalRating: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 8,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F59E0B',
    marginLeft: 4,
  },
  reviewCount: {
    fontSize: 12,
    color: '#6B7280',
  },
  productModalPrice: {
    fontSize: 28,
    fontWeight: '700',
    color: '#6366F1',
    marginBottom: 8,
  },
  discountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  discountText: {
    backgroundColor: '#EF4444',
    color: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    fontSize: 12,
    fontWeight: '600',
    marginRight: 8,
  },
  originalPrice: {
    fontSize: 14,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  prescriptionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 16,
  },
  prescriptionText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  infoValue: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
  },
  inStock: {
    color: '#10B981',
  },
  outOfStock: {
    color: '#EF4444',
  },
  descriptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  descriptionText: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  addToCartButton: {
    backgroundColor: '#6366F1',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 20,
  },
  disabledButton: {
    backgroundColor: '#D1D5DB',
  },
  addToCartButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  cartModalContainer: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  cartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  cartTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  clearCartText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyCartContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyCartText: {
    fontSize: 18,
    fontWeight: '500',
    color: '#6B7280',
    marginBottom: 20,
  },
  startShoppingButton: {
    backgroundColor: '#6366F1',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  startShoppingButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  cartContent: {
    flex: 1,
  },
  cartItemsContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  cartItemImage: {
    width: 70,
    height: 70,
    borderRadius: 12,
  },
  cartItemDetails: {
    flex: 1,
    marginLeft: 12,
  },
  cartItemName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  cartItemPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6366F1',
  },
  quantityControl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    marginRight: 12,
  },
  quantityButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6366F1',
  },
  quantityText: {
    width: 32,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '500',
  },
  removeItemButton: {
    padding: 8,
  },
  orderNotesContainer: {
    marginTop: 20,
    marginBottom: 16,
  },
  orderNotesLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  orderNotesInput: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    height: 80,
    textAlignVertical: 'top',
    fontSize: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  deliveryTimeContainer: {
    marginTop: 16,
    marginBottom: 20,
  },
  deliveryTimeLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  timeSlotButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    marginRight: 12,
  },
  selectedTimeSlotButton: {
    backgroundColor: '#6366F1',
  },
  timeSlotText: {
    fontSize: 12,
    color: '#6B7280',
  },
  selectedTimeSlotText: {
    color: '#FFFFFF',
  },
  cartSummary: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  summaryValue: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#6366F1',
  },
  checkoutButton: {
    backgroundColor: '#6366F1',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  checkoutButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  searchModalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  searchModalContent: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    marginLeft: 8,
  },
  cancelButtonText: {
    fontSize: 14,
    color: '#6366F1',
    fontWeight: '600',
  },
  searchContent: {
    flex: 1,
    padding: 20,
  },
  searchActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
  },
  searchActionButtonText: {
    fontSize: 14,
    color: '#059669',
    marginLeft: 8,
    fontWeight: '500',
  },
  searchSection: {
    marginBottom: 24,
  },
  searchSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  recentSearchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  recentSearchText: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 12,
  },
  popularTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  popularTag: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },
  popularTagText: {
    fontSize: 13,
    color: '#6B7280',
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 8,
  },
  navItem: {
    alignItems: 'center',
    padding: 8,
    minWidth: 60,
  },
  activeNavItem: {
    backgroundColor: '#EEF2FF',
    borderRadius: 10,
  },
  navText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
    fontWeight: '600',
  },
  activeNavText: {
    color: '#6366F1',
    fontWeight: '700',
  },
});
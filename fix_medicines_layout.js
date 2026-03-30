const fs = require('fs');
const target = 'c:\\\\Users\\\\itss P\\\\Desktop\\\\Confidentials\\\\LifeNet\\\\ZIVANTE\\\\frontend\\\\app\\\\(user)\\\\medicines.tsx';
let content = fs.readFileSync(target, 'utf8');

// 1. Imports
content = content.split("import { SafeAreaProvider } from 'react-native-safe-area-context';").join(
  "import { useSafeAreaInsets } from 'react-native-safe-area-context';\\nimport { BlurView } from 'expo-blur';"
);

// 2. State & Fetch
const stateStr = "const [isProcessingPayment, setIsProcessingPayment] = useState(false);";
const addedState = `  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [isOrdersModalOpen, setIsOrdersModalOpen] = useState(false);
  const [myOrders, setMyOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const insets = useSafeAreaInsets();

  const fetchMyOrders = async () => {
    if (!auth.currentUser) return;
    setLoadingOrders(true);
    try {
      const q = query(collection(db, 'orders'), where('userId', '==', auth.currentUser.uid));
      const querySnapshot = await getDocs(q);
      const ordersList = [];
      querySnapshot.forEach((doc) => {
        ordersList.push({ id: doc.id, ...doc.data() });
      });
      ordersList.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
      setMyOrders(ordersList);
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoadingOrders(false);
    }
  };`;
if (content.includes(stateStr)) {
  content = content.split(stateStr).join(addedState);
} else {
  console.log('Failed to find state injection point.');
}

// 3. Layout wrapper replacement using direct string replacement for safety
content = content.replace(
  '<SafeAreaProvider>\\n      <SafeAreaView style={styles.container}>',
  '<View style={[styles.container, { paddingTop: insets.top }]}>'
);
content = content.replace(
  '<SafeAreaProvider>\\r\\n      <SafeAreaView style={styles.container}>',
  '<View style={[styles.container, { paddingTop: insets.top }]}>'
);
content = content.replace(
  '</SafeAreaView>\\n    </SafeAreaProvider>',
  '</View>'
);
content = content.replace(
  '</SafeAreaView>\\r\\n    </SafeAreaProvider>',
  '</View>'
);

// 4. Hook Orders Button
if (content.includes("router.push('/bookings')")) {
  content = content.replace("onPress={() => router.push('/bookings')}", "onPress={() => { setIsOrdersModalOpen(true); fetchMyOrders(); }}");
} else if (content.includes("router.push('/bookings' as any)")) {
  content = content.replace("onPress={() => router.push('/bookings' as any)}", "onPress={() => { setIsOrdersModalOpen(true); fetchMyOrders(); }}");
} else {
  content = content.replace("onPress={() => router.push('/(user)/orders')}", "onPress={() => { setIsOrdersModalOpen(true); fetchMyOrders(); }}");
}

// 5. Orders Modal Definition
const ordersModalFunction = `
  const renderOrdersModal = () => {
    return (
      <Modal visible={isOrdersModalOpen} transparent animationType="slide" onRequestClose={() => setIsOrdersModalOpen(false)}>
        <View style={styles.modalContainer}>
          <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setIsOrdersModalOpen(false)} />
          <BlurView intensity={80} tint="dark" style={[styles.searchModalContent, { height: height * 0.85 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>My Pharmacy Orders</Text>
              <TouchableOpacity onPress={() => setIsOrdersModalOpen(false)}>
                <Ionicons name="close-circle" size={26} color={T.inkMid} />
              </TouchableOpacity>
            </View>
            
            {loadingOrders ? (
              <ActivityIndicator size="large" color={T.accent} style={{ marginTop: 40 }} />
            ) : myOrders.length === 0 ? (
              <View style={styles.noResultsContainer}>
                <Ionicons name="receipt-outline" size={64} color={T.inkFaint} style={{ marginBottom: 16 }} />
                <Text style={styles.noResultsText}>No orders found.</Text>
              </View>
            ) : (
              <FlatList
                data={myOrders}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 40 }}
                renderItem={({ item }) => (
                  <View style={{ backgroundColor: T.surfaceAlt, padding: 18, borderRadius: 20, marginBottom: 16, borderWidth: 1, borderColor: T.borderStrong, shadowColor: T.accent, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <Text style={{ color: T.inkMid, fontSize: 13, fontWeight: '700', letterSpacing: 1 }}>ORDER #{item.id.slice(0, 8).toUpperCase()}</Text>
                      <View style={{ backgroundColor: item.status === 'Delivered' ? T.greenFaint : T.accentFaint, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, borderWidth: 1, borderColor: item.status === 'Delivered' ? T.green : T.accent }}>
                        <Text style={{ color: item.status === 'Delivered' ? T.green : T.accent, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' }}>{item.status || 'Processing'}</Text>
                      </View>
                    </View>
                    
                    <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: T.border, paddingVertical: 12, marginBottom: 12 }}>
                      {(item.items || []).map((prod, idx) => (
                        <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: Math.max(0, (item.items.length - 1 === idx) ? 0 : 8) }}>
                          <Text style={{ color: T.ink, fontSize: 15, flex: 1, marginRight: 8 }} numberOfLines={1}>{prod.quantity}x {prod.name}</Text>
                          <Text style={{ color: T.ink, fontSize: 15, fontWeight: '600' }}>₹{prod.price}</Text>
                        </View>
                      ))}
                    </View>
                    
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ color: T.inkFaint, fontSize: 13, fontWeight: '500' }}>
                        {item.createdAt ? new Date(item.createdAt.toDate()).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recent'}
                      </Text>
                      <Text style={{ color: T.accent, fontSize: 18, fontWeight: '800' }}>Total: ₹{(item.total || 0).toFixed(2)}</Text>
                    </View>
                  </View>
                )}
              />
            )}
          </BlurView>
        </View>
      </Modal>
    );
  };

  // Search Modal`;

if (content.includes('  // Search Modal')) {
  content = content.split('  // Search Modal').join(ordersModalFunction);
} else {
  console.log('Failed to attach orders modal function');
}

// 6. JSX insertion
if (content.includes('{renderSearchModal()}')) {
  content = content.split('{renderSearchModal()}').join('{renderOrdersModal()}\\n        {renderSearchModal()}');
}

fs.writeFileSync(target, content, 'utf8');
console.log('Successfully patched Medicines layout and added Orders tracker modal!');

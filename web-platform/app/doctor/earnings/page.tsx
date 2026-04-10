'use client';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import { DollarSign, TrendingUp, Calendar, CheckCircle, Clock } from 'lucide-react';

interface Transaction {
  id: string;
  patientName: string;
  appointmentDate: any;
  consultationFee: number;
  totalAmount: number;
  status: string;
  paymentMethod: string;
}

export default function Earnings() {
  const { user } = useAuthStore();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'completed' | 'pending'>('all');

  useEffect(() => {
    if (!user?.uid) return;

    const fetchTransactions = async () => {
      const q = query(
        collection(db, 'bookings'),
        where('doctorId', '==', user.uid),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setTransactions(snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Transaction[]);
      setLoading(false);
    };

    fetchTransactions();
  }, [user?.uid]);

  const completed = transactions.filter(t => t.status === 'completed');
  const pending = transactions.filter(t => t.status === 'confirmed' || t.status === 'pending');
  
  const totalEarned = completed.reduce((sum, t) => sum + (t.consultationFee || 0), 0);
  const expectedEarnings = pending.reduce((sum, t) => sum + (t.totalAmount || 0), 0);

  const filtered = transactions.filter(t => {
    if (filter === 'completed') return t.status === 'completed';
    if (filter === 'pending') return t.status === 'confirmed' || t.status === 'pending';
    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-8">
      <h1 className="text-3xl md:text-4xl font-bold mb-8">Earnings</h1>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 mb-8">
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <DollarSign className="text-green-400" size={32} />
            <TrendingUp className="text-green-400" size={20} />
          </div>
          <p className="text-sm text-gray-400 mb-2">Total Earned</p>
          <p className="text-3xl font-bold text-green-400">₹{totalEarned.toLocaleString()}</p>
          <p className="text-xs text-gray-500 mt-2">from {completed.length} consultations</p>
        </div>

        <div className="glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <Clock className="text-yellow-400" size={32} />
          </div>
          <p className="text-sm text-gray-400 mb-2">Expected</p>
          <p className="text-3xl font-bold text-yellow-400">₹{expectedEarnings.toLocaleString()}</p>
          <p className="text-xs text-gray-500 mt-2">from {pending.length} pending</p>
        </div>

        <div className="glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <CheckCircle className="text-primary" size={32} />
          </div>
          <p className="text-sm text-gray-400 mb-2">Completed</p>
          <p className="text-3xl font-bold">{completed.length}</p>
          <p className="text-xs text-gray-500 mt-2">consultations</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-4 mb-6 overflow-x-auto pb-2">
        {[
          { key: 'all', label: 'All Transactions' },
          { key: 'completed', label: 'Completed' },
          { key: 'pending', label: 'Pending' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key as any)}
            className={`px-6 py-3 rounded-xl font-medium transition whitespace-nowrap ${
              filter === tab.key
                ? 'bg-primary text-black'
                : 'glass hover:bg-white/10'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Transactions List */}
      <div className="glass rounded-2xl p-6">
        <h2 className="text-xl font-bold mb-6">Transaction History</h2>
        
        {filtered.length === 0 ? (
          <div className="text-center py-12">
            <DollarSign className="mx-auto mb-4 text-gray-600" size={64} />
            <p className="text-gray-400">No transactions found</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((transaction) => (
              <div key={transaction.id} className="flex flex-col md:flex-row md:items-center justify-between p-4 bg-white/5 rounded-xl gap-4">
                <div className="flex items-center gap-4 flex-1">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                    transaction.status === 'completed' ? 'bg-green-500/20' : 'bg-yellow-500/20'
                  }`}>
                    {transaction.status === 'completed' ? (
                      <CheckCircle className="text-green-400" size={24} />
                    ) : (
                      <Clock className="text-yellow-400" size={24} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold truncate">{transaction.patientName}</h3>
                    <div className="flex items-center gap-2 text-sm text-gray-400 mt-1">
                      <Calendar size={14} />
                      <span>{new Date(transaction.appointmentDate?.seconds * 1000).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-4">
                  <span className={`px-3 py-1 rounded-lg text-sm font-medium ${
                    transaction.status === 'completed' ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'
                  }`}>
                    {transaction.status}
                  </span>
                  <span className={`text-xl font-bold ${
                    transaction.status === 'completed' ? 'text-green-400' : 'text-yellow-400'
                  }`}>
                    ₹{transaction.status === 'completed' ? transaction.consultationFee : transaction.totalAmount}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, useWindowDimensions, Platform } from 'react-native';
import { usePromotionStore } from '../stores/promotionStore';
import { useProductStore } from '../stores/productStore';
import BranchSelector from '../components/BranchSelector';
import PromotionFormModal from '../components/PromotionFormModal';
import ConfirmationModal from '../components/ConfirmationModal';
import { CustomToast } from '../components/CustomToast';
import MainLayout from '../components/MainLayout';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Plus, Trash2, Percent, DollarSign, Edit, Ticket, MapPin, Layers, Tag, Search } from 'lucide-react-native';
import { useSettingStore } from '../stores/settingStore';

export default function PromotionListScreen() {
    const { settings } = useSettingStore();
    const { width } = useWindowDimensions();

    // Responsive Breakpoints
    const isDesktop = width >= 1024;
    const isTablet = width >= 768;
    const numColumns = isDesktop ? 3 : isTablet ? 2 : 1;

    const { promotions, branches, fetchPromotions, fetchInitialData, createPromotion, updatePromotion, deletePromotion, isLoading } = usePromotionStore();
    const { products: allProducts, fetchProducts } = useProductStore();

    const [user, setUser] = useState<any>(null);
    const [userRole, setUserRole] = useState('');
    const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
    const [isModalVisible, setModalVisible] = useState(false);
    const [editingPromo, setEditingPromo] = useState<any>(null);
    const [deleteModal, setDeleteModal] = useState({ visible: false, id: '' });
    const [toast, setToast] = useState({ visible: false, message: '', type: 'success' as 'success' | 'error' });

    useEffect(() => {
        AsyncStorage.getItem('user').then(u => {
            if (u) {
                const user = JSON.parse(u);
                setUser(user);
                setUserRole(user.role);
                if (user.role === 'OWNER') {
                    fetchInitialData();
                    fetchProducts();
                } else {
                    fetchInitialData(user.branchId);
                    fetchPromotions();
                    fetchProducts(user.branchId);
                }
            }
        });
    }, []);

    useEffect(() => {
        if (userRole === 'OWNER' && branches.length > 0 && !selectedBranchId && user) {
            const defaultId = user.branch.id;
            setSelectedBranchId(defaultId);
            fetchPromotions(defaultId);
            fetchInitialData(defaultId);
        }
    }, [userRole, branches, user]);

    const handleBranchChange = (id: string) => {
        setSelectedBranchId(id);
        fetchPromotions(id);
        fetchInitialData(id);
    };

    const handleOpenAdd = () => { setEditingPromo(null); setModalVisible(true); };
    const handleOpenEdit = (item: any) => { setEditingPromo(item); setModalVisible(true); };

    const handleFormSubmit = async (data: any) => {
        try {
            if (data.id) {
                await updatePromotion(data.id, data);
                setToast({ visible: true, message: 'Promo diperbarui', type: 'success' });
            } else {
                await createPromotion(data);
                setToast({ visible: true, message: 'Promo diterbitkan', type: 'success' });
            }
            const refreshId = userRole === 'OWNER' ? selectedBranchId : undefined;
            fetchPromotions(refreshId as string);
        } catch (error) {
            setToast({ visible: true, message: 'Gagal memproses data', type: 'error' });
        }
    };

    const executeDelete = async () => {
        await deletePromotion(deleteModal.id);
        setDeleteModal({ visible: false, id: '' });
        setToast({ visible: true, message: 'Promo dihapus', type: 'success' });
    };

    const renderItem = ({ item }: { item: any }) => {
        const config = (() => {
            switch (item.type) {
                case 'TRANSACTION': return { label: 'BILL', color: '#F97316', bg: 'bg-orange-50', icon: Ticket };
                case 'BUNDLE': return { label: 'BUNDLE', color: '#10B981', bg: 'bg-emerald-50', icon: Layers };
                default: return { label: 'PRODUK', color: '#6366F1', bg: 'bg-indigo-50', icon: Tag };
            }
        })();

        return (
            <View style={{ width: `${100 / numColumns}%`, padding: 6 }}>
                <View className="flex-row overflow-hidden bg-white border border-slate-100 shadow-sm rounded-2xl h-24">
                    <View className={`w-16 justify-center items-center ${config.bg}`}>
                        <config.icon size={20} color={config.color} />
                        <Text className="text-[7px] font-black mt-1" style={{ color: config.color }}>{config.label}</Text>
                    </View>
                    <View className="w-[1px] bg-slate-100 my-2 border-l border-dashed border-slate-200" />
                    <View className="flex-1 p-3 justify-center">
                        <Text className="text-xs font-black text-slate-800" numberOfLines={1}>{item.name}</Text>
                        <Text className="text-[9px] font-bold text-slate-400 uppercase mb-1">{item.code}</Text>
                        <View className="flex-row items-center justify-between">
                            <Text className="text-sm font-black" style={{ color: config.color }}>
                                {item.discountPct ? `${item.discountPct}% OFF` : `${settings.currencySymbol}${item.discountAmt / 1000}K`}
                            </Text>
                            <View className="flex-row gap-1">
                                <TouchableOpacity onPress={() => handleOpenEdit(item)} className="p-1.5 bg-slate-50 rounded-lg border border-slate-100">
                                    <Edit size={12} color="#64748B" />
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => setDeleteModal({ visible: true, id: item.id })} className="p-1.5 bg-rose-50 rounded-lg border border-rose-100">
                                    <Trash2 size={12} color="#EF4444" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </View>
            </View>
        );
    };

    return (
        <MainLayout>
            <View className="relative flex-1 bg-slate-50">
                <CustomToast visible={toast.visible} message={toast.message} type={toast.type} onHide={() => setToast({ ...toast, visible: false })} />
                <View className="bg-white shadow-sm z-10 rounded-b-[30px] border-b border-slate-100">
                    <View className={`p-4 md:p-6 ${isTablet ? 'flex-row items-center justify-between' : 'flex-col'}`}>
                        <View className={isTablet ? '' : 'mb-4'}>
                            <Text className="text-xl font-black text-slate-900 tracking-tighter uppercase">Promo & Loyalty</Text>
                            <Text className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Manajemen Diskon Toko</Text>
                        </View>
                        {userRole === 'OWNER' && branches.length > 0 ? (
                            <View style={{ width: isTablet ? 250 : '100%' }}>
                                <BranchSelector branches={branches} selectedId={selectedBranchId} onSelect={handleBranchChange} />
                            </View>
                        ) : (
                            <View className="flex-row items-center bg-slate-50 px-3 py-2 rounded-xl border border-slate-100 self-start">
                                <MapPin size={14} color="#6366F1" />
                                <Text className="ml-2 text-[10px] font-black text-slate-500 uppercase">{user?.branch?.name || 'Cabang Aktif'}</Text>
                            </View>
                        )}
                    </View>
                </View>

                {isLoading ? (
                    <View className="flex-1 justify-center items-center"><ActivityIndicator size="large" color="#6366F1" /></View>
                ) : (
                    <FlatList
                        key={numColumns} numColumns={numColumns} data={promotions} renderItem={renderItem} keyExtractor={item => item.id}
                        contentContainerStyle={{ padding: 10, paddingBottom: 100, maxWidth: 1200, alignSelf: 'center', width: '100%' }}
                        ListEmptyComponent={<View className="mt-20 items-center opacity-30"><Ticket size={64} color="#94A3B8" /><Text className="mt-4 font-bold text-slate-400 uppercase">Tidak ada promo</Text></View>}
                    />
                )}

                <TouchableOpacity onPress={handleOpenAdd} className="absolute bottom-6 right-6 w-14 h-14 rounded-2xl justify-center items-center shadow-lg bg-indigo-600 active:scale-95" style={isDesktop ? { right: (width - 1100) / 2 + 24 } : {}}>
                    <Plus color="white" size={28} strokeWidth={3} />
                </TouchableOpacity>

                <PromotionFormModal visible={isModalVisible} onClose={() => setModalVisible(false)} onSubmit={handleFormSubmit} initialData={editingPromo} branches={branches} products={allProducts} userRole={userRole} />
                <ConfirmationModal visible={deleteModal.visible} title="Hapus Promo?" message="Data ini tidak dapat dikembalikan." confirmText="Hapus" isDanger onConfirm={executeDelete} onCancel={() => setDeleteModal({ visible: false, id: '' })} />
            </View>
        </MainLayout>
    );
}
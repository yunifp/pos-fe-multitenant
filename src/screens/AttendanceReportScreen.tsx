import React, { useEffect, useState, createElement } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity,
    ActivityIndicator, useWindowDimensions, Platform, Alert,
    Linking
} from 'react-native';
import MainLayout from '../components/MainLayout';
import { useHRStore } from '../stores/hrStore';
import {
    FileText, Download, TrendingUp, AlertCircle,
    CheckCircle2, Calendar as CalendarIcon, ArrowRight, Filter
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import BranchSelector from '../components/BranchSelector';
import DateTimePicker from '@react-native-community/datetimepicker';

export default function AttendanceReportScreen() {
    const { width } = useWindowDimensions();
    const isDesktop = width >= 1024;
    const isTablet = width >= 768 && width < 1024;

    const {
        attendanceReport,
        fetchAttendanceReport,
        isLoading,
        branches,
        fetchBranches,
        exportAttendance
    } = useHRStore();

    const [user, setUser] = useState<any>(null);
    const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

    // --- STATE TANGGAL ---
    const [startDate, setStartDate] = useState(new Date());
    const [endDate, setEndDate] = useState(new Date());
    const [activeRange, setActiveRange] = useState<number | 'custom' | 'today'>(7);
    const [showPicker, setShowPicker] = useState<'START' | 'END' | null>(null);

    useEffect(() => {
        const init = async () => {
            const storedUser = await AsyncStorage.getItem('user');
            if (storedUser) {
                const parsed = JSON.parse(storedUser);
                setUser(parsed);
                setSelectedBranchId(parsed.branch.id);
                if (parsed.role === 'OWNER') await fetchBranches();

                const start = new Date();
                start.setDate(start.getDate() - 7);
                setStartDate(start);

                fetchAttendanceReport(start.toISOString(), new Date().toISOString(), parsed.branch.id);
            }
        };
        init();
    }, []);

    const handleBranchChange = (branchId: string) => {
        setSelectedBranchId(branchId);
        fetchAttendanceReport(startDate.toISOString(), endDate.toISOString(), branchId);
    };

    const applyShortcut = (mode: number | 'today') => {
        const end = new Date();
        const start = new Date();

        if (mode === 'today') {
            start.setHours(0, 0, 0, 0);
            setActiveRange('today');
        } else if (mode === 0) {
            start.setDate(1);
            setActiveRange(0);
        } else {
            start.setDate(end.getDate() - mode);
            setActiveRange(mode);
        }

        setStartDate(start);
        setEndDate(end);

        if (selectedBranchId) {
            fetchAttendanceReport(start.toISOString(), end.toISOString(), selectedBranchId);
        }
    };

    const onDateChange = (event: any, selectedDate?: Date) => {
        const currentType = showPicker;
        setShowPicker(null);

        if (selectedDate) {
            let newStart = startDate;
            let newEnd = endDate;

            if (currentType === 'START') {
                setStartDate(selectedDate);
                newStart = selectedDate;
            } else {
                setEndDate(selectedDate);
                newEnd = selectedDate;
            }

            setActiveRange('custom');
            if (selectedBranchId) fetchAttendanceReport(newStart.toISOString(), newEnd.toISOString(), selectedBranchId);
        }
    };

    const StatCard = ({ title, value, icon: Icon, color, bgColor }: any) => (
        <View className={`flex-1 min-w-[120px] p-4 rounded-[24px] bg-white border border-slate-100 shadow-sm m-1.5`}>
            <View className={`w-10 h-10 ${bgColor} rounded-xl items-center justify-center mb-3`}>
                <Icon size={20} color={color} />
            </View>
            <Text className="text-[10px] font-black tracking-widest uppercase text-slate-400">{title}</Text>
            <Text className="mt-0.5 text-2xl font-black text-slate-900">{value}</Text>
        </View>
    );

    return (
        <MainLayout>
            <ScrollView className="flex-1 bg-slate-50/50" contentContainerStyle={{ padding: isDesktop ? 30 : 16 }}>

                {/* HEADER SECTION - COMPACT */}
                <View className={`mb-6 flex-row flex-wrap justify-between items-end gap-4`}>
                    <View className="flex-1 min-w-[280px]">
                        <View className="flex-row items-center mb-1">
                            <View className="w-1 h-5 bg-indigo-600 rounded-full mr-2" />
                            <Text className="text-xl font-black tracking-tight text-slate-900">Log Kehadiran</Text>
                        </View>
                        <Text className="text-xs font-medium text-slate-500 italic">Monitoring presensi staff secara real-time.</Text>
                    </View>

                    <View className={`flex-row items-center gap-2 ${!isDesktop && 'w-full'}`}>
                        {user?.role === 'OWNER' && (
                            <View className={`${isDesktop ? 'w-56' : 'flex-1'} shadow-sm`}>
                                <BranchSelector
                                    branches={branches}
                                    selectedId={selectedBranchId}
                                    onSelect={handleBranchChange}
                                />
                            </View>
                        )}
                        <TouchableOpacity
                            onPress={() => exportAttendance(startDate.toISOString(), endDate.toISOString(), selectedBranchId)}
                            className="bg-emerald-600 rounded-xl h-[44px] px-4 flex-row items-center justify-center shadow-lg shadow-emerald-100"
                        >
                            <Download size={18} color="white" />
                            {isDesktop && <Text className="ml-2 text-[10px] font-black text-white uppercase tracking-widest">Export</Text>}
                        </TouchableOpacity>
                    </View>
                </View>

                {/* STATS SECTION - COMPACT GRID */}
                <View className="flex-row flex-wrap mb-6 -mx-1.5">
                    <StatCard title="Total Hadir" value={attendanceReport?.stats?.total || 0} icon={TrendingUp} color="#4F46E5" bgColor="bg-indigo-50" />
                    <StatCard title="Tepat Waktu" value={attendanceReport?.stats?.ontime || 0} icon={CheckCircle2} color="#10B981" bgColor="bg-emerald-50" />
                    <StatCard title="Terlambat" value={attendanceReport?.stats?.late || 0} icon={AlertCircle} color="#F43F5E" bgColor="bg-rose-50" />
                </View>

                {/* FILTER CARD - RESPONSIVE */}
                <View className="mb-6 bg-white rounded-[28px] border border-slate-100 shadow-sm overflow-hidden">
                    {/* Header */}
                    <View className="px-4 py-4 md:px-6 md:py-5 border-b border-slate-100">
                        <View className="flex-row items-center">
                            <View className="p-2 bg-slate-50 rounded-lg">
                                <Filter size={14} color="#64748B" />
                            </View>
                            <Text className="ml-3 text-xs font-black text-slate-700 uppercase tracking-widest">Filter</Text>
                        </View>
                    </View>

                    {/* Content */}
                    <View className="px-4 py-4 md:px-6 md:py-5 gap-4">
                        {/* Shortcuts */}
                        <View className="flex-row flex-wrap gap-2">
                            {[
                                { label: 'Hari Ini', val: 'today' },
                                { label: '7 Hari', val: 7 },
                                { label: '30 Hari', val: 30 },
                                { label: 'Bulan Ini', val: 0 },
                            ].map((item: any) => (
                                <TouchableOpacity
                                    key={item.val}
                                    onPress={() => applyShortcut(item.val)}
                                    activeOpacity={0.7}
                                    className={`px-3 py-2 rounded-full border ${
                                        activeRange === item.val
                                            ? 'bg-indigo-600 border-indigo-600'
                                            : 'bg-slate-50 border-slate-200'
                                    }`}
                                >
                                    <Text className={`text-[10px] font-black uppercase tracking-tighter ${
                                        activeRange === item.val ? 'text-white' : 'text-slate-500'
                                    }`}>
                                        {item.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        {/* Date Range */}
                        <View className={`${isDesktop ? 'flex-row items-end' : 'flex-col'} gap-3`}>
                            {/* Start Date */}
                            <View className={isDesktop ? 'flex-1' : 'w-full'}>
                                <Text className="text-[9px] font-black text-slate-400 mb-2 ml-1 uppercase tracking-widest">Dari</Text>
                                {Platform.OS === 'web' ? (
                                    createElement('input', {
                                        type: 'date',
                                        value: startDate.toISOString().split('T')[0],
                                        onChange: (e: any) => {
                                            const d = new Date(e.target.value);
                                            setStartDate(d);
                                            setActiveRange('custom');
                                            if (selectedBranchId) fetchAttendanceReport(d.toISOString(), endDate.toISOString(), selectedBranchId);
                                        },
                                        className: "w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 transition-colors"
                                    })
                                ) : (
                                    <TouchableOpacity
                                        onPress={() => setShowPicker('START')}
                                        className="flex-row items-center h-10 px-3 border border-slate-200 rounded-xl bg-slate-50 active:bg-slate-100"
                                    >
                                        <CalendarIcon size={14} color="#6366f1" />
                                        <Text className="ml-2 text-[11px] font-bold text-slate-700 flex-1">
                                            {startDate.toLocaleDateString('id-ID')}
                                        </Text>
                                    </TouchableOpacity>
                                )}
                            </View>

                            {/* Divider */}
                            {isDesktop && (
                                <View className="pt-2">
                                    <ArrowRight size={14} color="#cbd5e1" />
                                </View>
                            )}

                            {/* End Date */}
                            <View className={isDesktop ? 'flex-1' : 'w-full'}>
                                <Text className="text-[9px] font-black text-slate-400 mb-2 ml-1 uppercase tracking-widest">Sampai</Text>
                                {Platform.OS === 'web' ? (
                                    createElement('input', {
                                        type: 'date',
                                        value: endDate.toISOString().split('T')[0],
                                        onChange: (e: any) => {
                                            const d = new Date(e.target.value);
                                            setEndDate(d);
                                            setActiveRange('custom');
                                            if (selectedBranchId) fetchAttendanceReport(startDate.toISOString(), d.toISOString(), selectedBranchId);
                                        },
                                        className: "w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 transition-colors"
                                    })
                                ) : (
                                    <TouchableOpacity
                                        onPress={() => setShowPicker('END')}
                                        className="flex-row items-center h-10 px-3 border border-slate-200 rounded-xl bg-slate-50 active:bg-slate-100"
                                    >
                                        <CalendarIcon size={14} color="#6366f1" />
                                        <Text className="ml-2 text-[11px] font-bold text-slate-700 flex-1">
                                            {endDate.toLocaleDateString('id-ID')}
                                        </Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>
                    </View>
                </View>

                {/* LOG TABLE - COMPACT */}
                <View className="bg-white rounded-[32px] overflow-hidden shadow-sm border border-slate-100 mb-10">
                    <View className="bg-slate-50/50 px-6 py-4 border-b border-slate-100 flex-row items-center justify-between">
                        <Text className="text-sm font-black text-slate-800 uppercase tracking-tight">Rincian Log Presensi</Text>
                        <View className="bg-indigo-600 px-3 py-1 rounded-full">
                            <Text className="text-[10px] font-bold text-white uppercase">{attendanceReport?.data.length || 0} Data</Text>
                        </View>
                    </View>

                    {isLoading ? (
                        <View className="py-20"><ActivityIndicator size="small" color="#6366f1" /></View>
                    ) : (
                        <View className="p-2">
                            {attendanceReport?.data.map((item: any, index: number) => (
                                <View key={item.id} className={`flex-row items-center justify-between px-4 py-3.5 ${index !== attendanceReport.data.length - 1 ? 'border-b border-slate-50' : ''}`}>
                                    <View className="flex-row items-center flex-1 pr-4">
                                        <View className="w-9 h-9 items-center justify-center bg-indigo-50 rounded-xl mr-3">
                                            <Text className="text-xs font-black text-indigo-600 uppercase">{item.user.fullName.charAt(0)}</Text>
                                        </View>
                                        <View className="flex-1">
                                            <Text className="text-xs font-bold text-slate-900" numberOfLines={1}>{item.user.fullName}</Text>
                                            <Text className="text-[10px] font-medium text-slate-400 uppercase tracking-tighter" numberOfLines={1}>
                                                {item.user.branch.name} • {new Date(item.clockIn).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                                            </Text>
                                        </View>
                                    </View>

                                    <View className="items-end min-w-[80px]">
                                        <Text className="text-sm font-black text-slate-800 tabular-nums">
                                            {new Date(item.clockIn).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                        </Text>
                                        <View className={`mt-0.5 px-2 py-0.5 rounded-md ${item.status === 'LATE' ? 'bg-rose-50' : 'bg-emerald-50'}`}>
                                            <Text className={`text-[8px] font-black uppercase ${item.status === 'LATE' ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                {item.status === 'LATE' ? 'Late' : 'On-Time'}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                            ))}

                            {attendanceReport?.data.length === 0 && (
                                <View className="items-center py-16">
                                    <FileText size={40} color="#E2E8F0" />
                                    <Text className="mt-2 text-xs italic font-bold text-slate-300 uppercase tracking-widest text-center">Data Kosong</Text>
                                </View>
                            )}
                        </View>
                    )}
                </View>

                {/* Native Picker (Mobile Only) */}
                {Platform.OS !== 'web' && showPicker && (
                    <DateTimePicker
                        value={showPicker === 'START' ? startDate : endDate}
                        mode="date"
                        display="default"
                        onChange={onDateChange}
                    />
                )}
            </ScrollView>
        </MainLayout>
    );
}
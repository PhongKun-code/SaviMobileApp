import {
  getDefaultCategoriesApi,
  getUserCategoriesApi,
  updateTransactionApi,
} from "@/services/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";

export default function TransactionEdit() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string;
    amount?: string;
    note?: string;
    type?: string;
    categoryName?: string;
  }>();
  const queryClient = useQueryClient();

  const [amountRaw, setAmountRaw] = useState<string>(() => {
    const initial = params.amount ? String(params.amount) : "";
    return initial.replace(/\D+/g, "");
  });
  const displayAmount = useMemo(() => {
    if (!amountRaw) return "";
    try {
      return Number(amountRaw).toLocaleString("vi-VN");
    } catch {
      return amountRaw;
    }
  }, [amountRaw]);
  const [note, setNote] = useState<string>(
    params.note ? String(params.note) : ""
  );

  const [type, setType] = useState<"EXPENSE" | "INCOME">(
    params.type === "INCOME" || params.type === "EXPENSE"
      ? (params.type as any)
      : "EXPENSE"
  );

  const [selectedCategory, setSelectedCategory] = useState<{
    kind: "default" | "user";
    id: string;
    name: string;
    type?: "EXPENSE" | "INCOME";
  } | null>(null);
  const [openDropdown, setOpenDropdown] = useState(false);

  // Fetch categories
  const { data: defaultExpense } = useQuery({
    queryKey: ["default-categories", "EXPENSE"],
    queryFn: async () => (await getDefaultCategoriesApi("EXPENSE")).data as any,
  });
  const { data: defaultIncome } = useQuery({
    queryKey: ["default-categories", "INCOME"],
    queryFn: async () => (await getDefaultCategoriesApi("INCOME")).data as any,
  });
  const { data: userCategories } = useQuery({
    queryKey: ["user-categories"],
    queryFn: async () => (await getUserCategoriesApi()).data as any,
  });

  const allCategories = useMemo(() => {
    const defaults: Array<{
      id: string;
      name: string;
      type?: "EXPENSE" | "INCOME";
    }> = [
      ...((defaultExpense?.data ?? defaultExpense) || []),
      ...((defaultIncome?.data ?? defaultIncome) || []),
    ];
    const users: Array<{
      id: string;
      name: string;
      type?: "EXPENSE" | "INCOME";
    }> = (userCategories?.data ?? userCategories) || [];
    const list = [
      ...defaults.map((c) => ({
        kind: "default" as const,
        id: String((c as any).id),
        name: (c as any).name,
        type: (c as any).type,
      })),
      ...users.map((c) => ({
        kind: "user" as const,
        id: String((c as any).id),
        name: (c as any).name,
        type: (c as any).type,
      })),
    ];
    return list.filter((c) => c.type === type);
  }, [defaultExpense, defaultIncome, userCategories, type]);

  const { mutate: save, isPending } = useMutation({
    mutationFn: async () => {
      if (!params.id) throw new Error("Missing transaction id");
      const payload: {
        amount?: number;
        note?: string;
        type?: "EXPENSE" | "INCOME";
        categoryId?: string;
        defaultCategoryId?: string;
        userCategoryId?: string;
      } = {};
      if (amountRaw !== "") payload.amount = Number(amountRaw);
      if (note !== undefined) payload.note = note;
      if (type) payload.type = type;
      if (selectedCategory) {
        if (selectedCategory.kind === "default")
          payload.defaultCategoryId = selectedCategory.id;
        if (selectedCategory.kind === "user")
          payload.categoryId = selectedCategory.id;
      }
      return (await updateTransactionApi(params.id, payload)).data;
    },
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Đã cập nhật" });
      // refresh lists
      queryClient.invalidateQueries({ queryKey: ["transactions-list"] });
      queryClient.invalidateQueries({ queryKey: ["transactions-today"] });
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      router.back();
    },
    onError: (e: any) => {
      Toast.show({
        type: "error",
        text1: "Cập nhật thất bại",
        text2: e?.message,
      });
    },
  });

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
    >
      <Text style={{ fontSize: 20, fontWeight: "800" }}>Sửa giao dịch</Text>

      {/* Amount */}
      <View
        style={{
          backgroundColor: "white",
          borderRadius: 12,
          padding: 12,
          borderWidth: 1,
          borderColor: "#e5e7eb",
        }}
      >
        <Text style={{ color: "#6b7280", marginBottom: 6 }}>Số tiền</Text>
        <TextInput
          keyboardType="numeric"
          placeholder="0"
          placeholderTextColor="#000"
          value={displayAmount}
          onChangeText={(t) => setAmountRaw((t || "").replace(/\D+/g, ""))}
          style={{
            borderWidth: 1,
            borderColor: "#e5e7eb",
            borderRadius: 10,
            paddingHorizontal: 12,
            height: 44,
          }}
        />
      </View>

      {/* Type toggle */}
      <View
        style={{
          backgroundColor: "white",
          borderRadius: 12,
          padding: 12,
          borderWidth: 1,
          borderColor: "#e5e7eb",
        }}
      >
        <Text style={{ color: "#6b7280", marginBottom: 10 }}>
          Loại giao dịch
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {(
            [
              { key: "EXPENSE", label: "Chi tiêu" },
              { key: "INCOME", label: "Thu nhập" },
            ] as const
          ).map((opt) => (
            <TouchableOpacity
              key={opt.key}
              onPress={() => setType(opt.key as any)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: type === opt.key ? "#10b981" : "#e5e7eb",
              }}
            >
              <Text
                style={{
                  color: type === opt.key ? "white" : "#111827",
                  fontWeight: "700",
                }}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Category picker */}
      <View
        style={{
          backgroundColor: "white",
          borderRadius: 12,
          padding: 12,
          borderWidth: 1,
          borderColor: "#e5e7eb",
        }}
      >
        <Text style={{ color: "#6b7280", marginBottom: 10 }}>Danh mục</Text>
        <TouchableOpacity
          onPress={() => setOpenDropdown((v) => !v)}
          style={{
            borderWidth: 1,
            borderColor: "#e5e7eb",
            borderRadius: 10,
            paddingHorizontal: 12,
            height: 44,
            justifyContent: "center",
          }}
        >
          <Text style={{ fontWeight: "700", color: "#111827" }}>
            {selectedCategory?.name || params.categoryName || "Chọn danh mục"}
          </Text>
        </TouchableOpacity>
        {openDropdown && (
          <View
            style={{
              marginTop: 8,
              borderWidth: 1,
              borderColor: "#e5e7eb",
              borderRadius: 10,
              maxHeight: 300,
              overflow: "hidden",
            }}
          >
            <ScrollView>
              {allCategories.map((c) => (
                <TouchableOpacity
                  key={`${c.kind}-${c.id}`}
                  onPress={() => {
                    setSelectedCategory(c);
                    setOpenDropdown(false);
                  }}
                  style={{ paddingHorizontal: 12, paddingVertical: 12 }}
                >
                  <Text style={{ color: "#111827", fontWeight: "600" }}>
                    {c.name}
                  </Text>
                  <Text style={{ color: "#6b7280", marginTop: 2 }}>
                    {c.type === "INCOME" ? "Thu nhập" : "Chi tiêu"} •{" "}
                    {c.kind === "default" ? "Mặc định" : "Cá nhân"}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Note */}
      <View
        style={{
          backgroundColor: "white",
          borderRadius: 12,
          padding: 12,
          borderWidth: 1,
          borderColor: "#e5e7eb",
        }}
      >
        <Text style={{ color: "#6b7280", marginBottom: 6 }}>Ghi chú</Text>
        <TextInput
          placeholder="Nhập ghi chú"
          placeholderTextColor="#000"
          value={note}
          onChangeText={setNote}
          style={{
            borderWidth: 1,
            borderColor: "#e5e7eb",
            borderRadius: 10,
            paddingHorizontal: 12,
            height: 44,
          }}
        />
      </View>

      <View style={{ height: 8 }} />

      <TouchableOpacity
        onPress={() => save()}
        disabled={isPending}
        style={{
          height: 48,
          borderRadius: 10,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#10b981",
          opacity: isPending ? 0.6 : 1,
        }}
      >
        <Text style={{ color: "white", fontWeight: "800" }}>Lưu</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

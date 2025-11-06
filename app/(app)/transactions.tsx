import {
  deleteTransactionApi,
  getDefaultCategoriesApi,
  getTransactionsApi,
  getUserApi,
  getUserCategoriesApi,
} from "@/services/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Image,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SwipeListView } from "react-native-swipe-list-view";

type Txn = {
  id: string | number;
  amount: number | string;
  type?: "EXPENSE" | "INCOME" | string;
  note?: string;
  categoryName?: string;
  date?: string;
  createdAt?: string;
};

export default function Transactions() {
  const router = useRouter();
  const [filter, setFilter] = useState<"ALL" | "EXPENSE" | "INCOME">("ALL");
  const [selectedCategory, setSelectedCategory] = useState<{
    kind: "default" | "user";
    id: string;
    name: string;
    type?: "EXPENSE" | "INCOME";
  } | null>(null);
  const [openCategoryDropdown, setOpenCategoryDropdown] = useState(false);
  const queryClient = useQueryClient();

  const { mutate: deleteTx } = useMutation({
    mutationFn: async (id: string | number) =>
      (await deleteTransactionApi(id)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions-list"] });
      queryClient.invalidateQueries({ queryKey: ["transactions-today"] });
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
    },
  });

  const { data: userData } = useQuery({
    queryKey: ["me"],
    queryFn: async () => (await getUserApi()).data as any,
  });

  const queryKey = useMemo(
    () => [
      "transactions-list",
      userData?.userId,
      filter,
      selectedCategory?.kind ?? "none",
      selectedCategory?.id ?? "",
    ],
    [userData?.userId, filter, selectedCategory?.kind, selectedCategory?.id]
  );

  // Fetch categories (default for both types + all user categories)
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
    const mapped = [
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
    return mapped;
  }, [defaultExpense, defaultIncome, userCategories]);

  const {
    data: txData,
    isFetching,
    refetch,
  } = useQuery({
    queryKey,
    enabled: Boolean(userData?.userId),
    queryFn: async () =>
      (
        await getTransactionsApi(userData!.userId, {
          type: filter === "ALL" ? undefined : filter,
          categoryId:
            selectedCategory?.kind === "user" ? selectedCategory.id : undefined,
          defaultCategoryId:
            selectedCategory?.kind === "default"
              ? selectedCategory.id
              : undefined,
        })
      ).data as { data?: Txn[] } | Txn[],
    staleTime: 0,
    refetchOnMount: true,
  });

  const items: Txn[] = Array.isArray(txData)
    ? (txData as Txn[])
    : (txData as any)?.data ?? [];

  return (
    <View style={{ flex: 1, paddingTop: 22 }}>
      {/* Filter Bar */}
      <View
        style={{
          flexDirection: "row",
          gap: 8,
          paddingHorizontal: 16,
          paddingBottom: 8,
        }}
      >
        {(
          [
            { key: "ALL", label: "Tất cả" },
            { key: "EXPENSE", label: "Chi tiêu" },
            { key: "INCOME", label: "Thu nhập" },
          ] as const
        ).map((b) => {
          const active = filter === b.key;
          return (
            <TouchableOpacity
              key={b.key}
              onPress={() => setFilter(b.key)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: active ? "#10b981" : "#e5e7eb",
              }}
            >
              <Text
                style={{
                  color: active ? "white" : "#111827",
                  fontWeight: "700",
                }}
              >
                {b.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Category Dropdown */}
      <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
        <TouchableOpacity
          onPress={() => setOpenCategoryDropdown((v) => !v)}
          style={{
            backgroundColor: "white",
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 12,
            borderWidth: 1,
            borderColor: "#e5e7eb",
          }}
        >
          <Text style={{ fontWeight: "700", color: "#111827" }}>
            {selectedCategory ? selectedCategory.name : "Lọc theo danh mục"}
          </Text>
          <Text style={{ color: "#6b7280", marginTop: 4 }}>
            {selectedCategory
              ? selectedCategory.type === "INCOME"
                ? "Thu nhập"
                : "Chi tiêu"
              : "Tất cả danh mục"}
          </Text>
        </TouchableOpacity>

        {openCategoryDropdown && (
          <View
            style={{
              backgroundColor: "white",
              borderRadius: 12,
              marginTop: 8,
              borderWidth: 1,
              borderColor: "#e5e7eb",
              maxHeight: 320,
              overflow: "hidden",
            }}
          >
            <TouchableOpacity
              onPress={() => {
                setSelectedCategory(null);
                setOpenCategoryDropdown(false);
              }}
              style={{ paddingHorizontal: 12, paddingVertical: 12 }}
            >
              <Text style={{ color: "#111827", fontWeight: "700" }}>
                Tất cả danh mục
              </Text>
            </TouchableOpacity>
            <View style={{ height: 1, backgroundColor: "#e5e7eb" }} />
            <ScrollView>
              {allCategories.map((c) => (
                <TouchableOpacity
                  key={`${c.kind}-${c.id}`}
                  onPress={() => {
                    setSelectedCategory(c);
                    setOpenCategoryDropdown(false);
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

      {/* List with swipe-to-delete */}
      <SwipeListView
        data={items}
        keyExtractor={(item: Txn) => String(item.id)}
        refreshControl={
          <RefreshControl refreshing={isFetching} onRefresh={refetch} />
        }
        disableRightSwipe
        rightOpenValue={-88}
        friction={12}
        tension={40}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        ListEmptyComponent={() => (
          <View
            style={{
              backgroundColor: "white",
              borderRadius: 12,
              padding: 16,
              marginTop: 8,
              alignItems: "center",
              marginHorizontal: 16,
            }}
          >
            <Text style={{ color: "#6b7280", textAlign: "center" }}>
              Chưa có giao dịch nào.
            </Text>
          </View>
        )}
        renderItem={({ item }) => {
          const isIncome = item.type === "INCOME";
          const amountSigned = `${isIncome ? "+" : "-"} ${Number(
            item.amount
          ).toLocaleString("vi-VN")} VND`;
          const typeLabel = isIncome ? "Thu nhập" : "Chi tiêu";
          return (
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: "/transaction-edit",
                  params: {
                    id: String(item.id),
                    amount: String(item.amount ?? ""),
                    note: String(item.note ?? ""),
                    type: String(item.type ?? ""),
                    categoryName: String(item.categoryName ?? ""),
                  },
                })
              }
              style={{
                backgroundColor: "white",
                borderRadius: 12,
                padding: 12,
                marginTop: 8,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              {/* Simple swipe-to-delete: long-press to confirm delete */}
              <Image
                source={require("../../assets/images/transaction.png")}
                style={{
                  width: 32,
                  height: 32,
                  tintColor: isIncome ? "#22c55e" : "#ef4444",
                }}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700" }}>{typeLabel}</Text>
                <Text
                  style={{
                    color: isIncome ? "#22c55e" : "#ef4444",
                    fontWeight: "700",
                    marginTop: 2,
                  }}
                >
                  {amountSigned}
                </Text>
                <Text style={{ color: "#6b7280", marginTop: 2 }}>
                  {item.categoryName ?? item.note ?? "Giao dịch"}
                </Text>
                <Text style={{ color: "#9ca3af", marginTop: 2 }}>
                  {(() => {
                    const dateStr = item.date ?? item.createdAt ?? "";
                    if (!dateStr) return "";
                    try {
                      const date = new Date(dateStr);
                      return date.toLocaleDateString("vi-VN", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                    } catch {
                      return dateStr;
                    }
                  })()}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
        renderHiddenItem={({ item }) => (
          <View
            style={{
              height: "100%",
              marginTop: 8,
              borderRadius: 12,
              overflow: "hidden",
              alignItems: "flex-end",
            }}
          >
            <TouchableOpacity
              onPress={() => deleteTx(item.id)}
              style={{
                width: 88,
                height: "100%",
                backgroundColor: "#ef4444",
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: "white", fontWeight: "800" }}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

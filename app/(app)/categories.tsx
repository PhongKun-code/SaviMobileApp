import { deleteUserCategoryApi, getUserCategoriesApi } from "@/services/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { RefreshControl, Text, TouchableOpacity, View } from "react-native";
import { SwipeListView } from "react-native-swipe-list-view";
import Toast from "react-native-toast-message";

type TxType = "EXPENSE" | "INCOME";

export default function CategoriesScreen() {
  const queryClient = useQueryClient();
  const [type, setType] = useState<TxType>("EXPENSE");

  const { data, isFetching, refetch } = useQuery({
    queryKey: ["user-categories", type],
    queryFn: async () => (await getUserCategoriesApi(type)).data as any,
  });

  const list: Array<{ id: string; name: string }> = Array.isArray(data)
    ? data
    : data?.data || [];

  const { mutate: remove, isPending } = useMutation({
    mutationFn: async (id: string) => (await deleteUserCategoryApi(id)).data,
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Đã xoá danh mục" });
      queryClient.invalidateQueries({ queryKey: ["user-categories", type] });
    },
    onError: (e: any) => {
      Toast.show({ type: "error", text1: "Xoá thất bại", text2: e?.message });
    },
  });
  return (
    <View style={{ flex: 1, paddingTop: 22 }}>
      {/* Toggle expense/income */}
      <View
        style={{
          flexDirection: "row",
          marginTop: 12,
          marginHorizontal: 16,
          backgroundColor: "#f3f4f6",
          borderRadius: 10,
        }}
      >
        {(
          [
            { k: "EXPENSE", label: "Tiền chi" },
            { k: "INCOME", label: "Tiền thu" },
          ] as const
        ).map((b) => {
          const active = type === b.k;
          return (
            <TouchableOpacity
              key={b.k}
              onPress={() => setType(b.k as TxType)}
              style={{
                flex: 1,
                paddingVertical: 12,
                alignItems: "center",
                borderRadius: 10,
                backgroundColor: active ? "#34d399" : "transparent",
              }}
            >
              <Text
                style={{
                  color: active ? "white" : "#111827",
                  fontWeight: "800",
                }}
              >
                {b.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* List */}
      <SwipeListView
        data={list}
        keyExtractor={(i) => String(i.id)}
        disableRightSwipe
        rightOpenValue={-88}
        friction={12}
        tension={40}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 24,
          paddingTop: 16,
        }}
        refreshControl={
          <RefreshControl refreshing={isFetching} onRefresh={refetch} />
        }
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
              {isFetching ? "Đang tải..." : "Chưa có danh mục"}
            </Text>
          </View>
        )}
        renderItem={({ item }) => (
          <View
            style={{
              backgroundColor: "white",
              borderRadius: 12,
              padding: 12,
              marginTop: 8,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <Text style={{ fontWeight: "700" }}>{item.name}</Text>
            <View style={{ flex: 1 }} />
            <Text style={{ color: "#9ca3af" }}>Vuốt để xoá</Text>
          </View>
        )}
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
              onPress={() => remove(String(item.id))}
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

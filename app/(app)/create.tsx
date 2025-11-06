import {
  createTransactionApi,
  createUserCategoryApi,
  getDefaultCategoriesApi,
  getUserCategoriesApi,
} from "@/services/api";
import { useAuthStore } from "@/store/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";

type TxType = "EXPENSE" | "INCOME";

export default function CreateTransaction() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [type, setType] = useState<TxType>("EXPENSE");
  const [note, setNote] = useState("");
  const [amountRaw, setAmountRaw] = useState<string>("");
  const [selectedDefaultCategoryId, setSelectedDefaultCategoryId] = useState<
    string | undefined
  >();
  const [selectedUserCategoryId, setSelectedUserCategoryId] = useState<
    string | undefined
  >();
  const [isCreateCategoryOpen, setIsCreateCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [pickedImageUri, setPickedImageUri] = useState<string | undefined>();
  const [pickedImagePreviewUri, setPickedImagePreviewUri] = useState<
    string | undefined
  >();

  const { data: categoriesData, isFetching } = useQuery({
    queryKey: ["default-categories", type],
    queryFn: async () => (await getDefaultCategoriesApi(type)).data as any,
  });

  const { data: userCategoriesData, isFetching: isFetchingUserCats } = useQuery(
    {
      queryKey: ["user-categories", type],
      queryFn: async () => (await getUserCategoriesApi(type)).data as any,
    }
  );

  console.log("Check =======", pickedImageUri);

  const displayAmount = useMemo(() => {
    if (!amountRaw) return "";
    try {
      return Number(amountRaw).toLocaleString("vi-VN");
    } catch {
      return amountRaw;
    }
  }, [amountRaw]);

  const categories: Array<{
    id: string;
    name: string;
    kind: "user" | "default";
  }> = useMemo(() => {
    const defaults = Array.isArray(categoriesData)
      ? categoriesData
      : categoriesData?.data;
    const users = Array.isArray(userCategoriesData)
      ? userCategoriesData
      : userCategoriesData?.data;
    const mapUser = (c: any) => ({
      id: String(c.id ?? c._id),
      name: c.name ?? c.title,
      kind: "user" as const,
    });
    const mapDefault = (c: any) => ({
      id: String(c.id ?? c._id),
      name: c.name ?? c.title,
      kind: "default" as const,
    });
    return [...(users ?? []).map(mapUser), ...(defaults ?? []).map(mapDefault)];
  }, [categoriesData, userCategoriesData]);

  const { mutate: createCategory, isPending: isCreatingCategory } = useMutation(
    {
      mutationFn: async () => {
        if (!newCategoryName.trim())
          throw new Error("Vui lòng nhập tên danh mục");
        if (!user?.id) throw new Error("Missing userId");
        return (
          await createUserCategoryApi(user.id, {
            name: newCategoryName.trim(),
            type,
          })
        ).data as any;
      },
      onSuccess: (data: any) => {
        Toast.show({ type: "success", text1: "Đã tạo danh mục" });
        setIsCreateCategoryOpen(false);
        const created = data?.data ?? data;
        const createdId = String(created?.id ?? created?._id ?? "");
        setNewCategoryName("");
        // Optimistically add to user categories so it shows immediately
        queryClient.setQueryData(["user-categories", type], (old: any) => {
          if (!old) return old;
          const list = Array.isArray(old) ? old : old?.data;
          const nextList = [...(list ?? []), created];
          return Array.isArray(old)
            ? nextList
            : ({ ...(old || {}), data: nextList } as any);
        });
        // Also invalidate to keep in sync with server
        queryClient.invalidateQueries({ queryKey: ["user-categories", type] });
        if (createdId) {
          setSelectedUserCategoryId(createdId);
          setSelectedDefaultCategoryId(undefined);
        }
      },
      onError: (e: any) => {
        Toast.show({
          type: "error",
          text1: "Tạo danh mục thất bại",
          text2: e?.message,
        });
      },
    }
  );

  const { mutate: submit, isPending } = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error("Missing userId");
      if (!amountRaw) throw new Error("Vui lòng nhập số tiền");
      return (
        await createTransactionApi({
          userId: user.id,
          type,
          amount: Number(amountRaw),
          note,
          defaultCategoryId: selectedUserCategoryId
            ? undefined
            : selectedDefaultCategoryId,
          userCategoryId: selectedUserCategoryId,
          imageData: pickedImageUri,
        })
      ).data;
    },
    onSuccess: () => {
      Toast.show({ type: "success", text1: "Đã tạo giao dịch" });
      // Refresh wallet balance and related data
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["transactions-today"] });
      // Also invalidate the specific key used on Home for today
      try {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, "0");
        const dd = String(today.getDate()).padStart(2, "0");
        const createdAtStart = `${yyyy}-${mm}-${dd}`;
        if (user?.id) {
          queryClient.invalidateQueries({
            queryKey: ["transactions-today", user.id, createdAtStart],
          });
        }
      } catch {}
      // Clear form fields
      setNote("");
      setAmountRaw("");
      setSelectedDefaultCategoryId(undefined);
      setSelectedUserCategoryId(undefined);
      setPickedImageUri(undefined);
      setPickedImagePreviewUri(undefined);
      router.back();
    },
    onError: (e: any) => {
      Toast.show({ type: "error", text1: "Tạo thất bại", text2: e?.message });
    },
  });

  return (
    <ScrollView style={{ flex: 1, paddingTop: 22 }}>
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
                backgroundColor: active ? "#f59e0b" : "transparent",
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

      {/* Note */}
      <View style={{ marginTop: 16, marginHorizontal: 16 }}>
        <Text style={{ color: "#6b7280", marginBottom: 6 }}>Ghi chú</Text>
        <TextInput
          placeholder="Chưa nhập vào"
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

      {/* Amount */}
      <View style={{ marginTop: 16, marginHorizontal: 16 }}>
        <Text style={{ color: "#6b7280", marginBottom: 6 }}>
          {type === "EXPENSE" ? "Tiền chi" : "Tiền thu"}
        </Text>
        <TextInput
          placeholder="0"
          keyboardType="numeric"
          value={displayAmount}
          onChangeText={(t) => {
            const digits = (t || "").replace(/\D+/g, "");
            setAmountRaw(digits);
          }}
          style={{
            borderWidth: 1,
            borderColor: "#e5e7eb",
            borderRadius: 10,
            paddingHorizontal: 12,
            height: 44,
          }}
        />
      </View>

      {/* Image picker */}
      <View style={{ marginTop: 16, marginHorizontal: 16 }}>
        <Text style={{ color: "#6b7280", marginBottom: 6 }}>
          Hình ảnh (tuỳ chọn)
        </Text>
        <View
          style={{ flexDirection: "row", alignItems: "center", gap: 12 as any }}
        >
          <TouchableOpacity
            onPress={async () => {
              try {
                const perm =
                  await ImagePicker.requestMediaLibraryPermissionsAsync();
                if (perm.status !== "granted") {
                  Toast.show({
                    type: "error",
                    text1: "Cần quyền truy cập ảnh",
                  });
                  return;
                }
                const result = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ImagePicker.MediaTypeOptions.Images,
                  quality: 0.8,
                  base64: true,
                });
                if (!result.canceled && result.assets && result.assets[0]) {
                  const a = result.assets[0];
                  setPickedImagePreviewUri(a.uri);
                  setPickedImageUri(a.base64 || undefined);
                }
              } catch (e: any) {
                Toast.show({
                  type: "error",
                  text1: "Chọn ảnh thất bại",
                  text2: e?.message,
                });
              }
            }}
            style={{
              height: 44,
              paddingHorizontal: 16,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 10,
              backgroundColor: "#f3f4f6",
              borderWidth: 1,
              borderColor: "#e5e7eb",
            }}
          >
            <Text style={{ fontWeight: "700", color: "#111827" }}>
              {pickedImagePreviewUri ? "Đổi ảnh" : "Chọn ảnh"}
            </Text>
          </TouchableOpacity>
          {pickedImagePreviewUri ? (
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Image
                source={{ uri: pickedImagePreviewUri }}
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 8,
                  marginRight: 8,
                }}
              />
              <TouchableOpacity
                onPress={() => {
                  setPickedImageUri(undefined);
                  setPickedImagePreviewUri(undefined);
                }}
                style={{
                  height: 32,
                  paddingHorizontal: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 8,
                  backgroundColor: "#fee2e2",
                  borderWidth: 1,
                  borderColor: "#fecaca",
                }}
              >
                <Text style={{ color: "#b91c1c", fontWeight: "700" }}>Xoá</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
        <Text style={{ color: "#9ca3af", marginTop: 6, fontSize: 12 }}>
          Ảnh sẽ được tải lên từ thiết bị của bạn.
        </Text>
      </View>

      {/* Categories grid */}
      <View style={{ marginTop: 16, paddingHorizontal: 16 }}>
        <Text style={{ fontWeight: "800", marginBottom: 8 }}>Danh mục</Text>
        <FlatList
          numColumns={3}
          data={[
            {
              id: "__create__",
              name: "Tạo danh mục mới",
              kind: "default" as const,
            },
            ...categories,
          ]}
          keyExtractor={(i) => i.id}
          columnWrapperStyle={{
            justifyContent: "space-between",
            marginBottom: 12,
          }}
          renderItem={({ item }) => {
            if (item.id === "__create__") {
              return (
                <TouchableOpacity
                  onPress={() => setIsCreateCategoryOpen(true)}
                  style={{
                    width: "32%",
                    height: 72,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: "#e5e7eb",
                    backgroundColor: "#f3f4f6",
                  }}
                >
                  <Text
                    style={{
                      fontWeight: "700",
                      textAlign: "center",
                      color: "#111827",
                    }}
                  >
                    + {item.name}
                  </Text>
                </TouchableOpacity>
              );
            }

            const active =
              selectedDefaultCategoryId === item.id ||
              selectedUserCategoryId === item.id;
            return (
              <TouchableOpacity
                onPress={() => {
                  if ((item as any).kind === "user") {
                    setSelectedUserCategoryId(item.id);
                    setSelectedDefaultCategoryId(undefined);
                  } else {
                    setSelectedDefaultCategoryId(item.id);
                    setSelectedUserCategoryId(undefined);
                  }
                }}
                style={{
                  width: "32%",
                  height: 72,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 12,
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? "#f59e0b" : "#e5e7eb",
                  backgroundColor: active ? "#fff7ed" : "white",
                }}
              >
                <Text style={{ fontWeight: "700", textAlign: "center" }}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={() => (
            <Text style={{ color: "#6b7280" }}>
              {isFetching ? "Đang tải danh mục..." : "Không có danh mục"}
            </Text>
          )}
        />
      </View>

      {/* Create Category Modal */}
      <Modal
        visible={isCreateCategoryOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsCreateCategoryOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.3)",
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 24,
          }}
        >
          <View
            style={{
              width: "100%",
              backgroundColor: "white",
              borderRadius: 12,
              padding: 16,
            }}
          >
            <Text style={{ fontWeight: "800", marginBottom: 12 }}>
              Tạo danh mục mới
            </Text>
            <Text style={{ color: "#6b7280", marginBottom: 6 }}>
              Loại: {type === "EXPENSE" ? "Tiền chi" : "Tiền thu"}
            </Text>
            <TextInput
              placeholder="Tên danh mục"
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              style={{
                borderWidth: 1,
                borderColor: "#e5e7eb",
                borderRadius: 10,
                paddingHorizontal: 12,
                height: 44,
                marginBottom: 12,
              }}
            />
            <View
              style={{
                flexDirection: "row",
                justifyContent: "flex-end",
                gap: 12 as any,
              }}
            >
              <TouchableOpacity
                onPress={() => {
                  setIsCreateCategoryOpen(false);
                  setNewCategoryName("");
                }}
                style={{
                  height: 40,
                  paddingHorizontal: 16,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 10,
                  backgroundColor: "#f3f4f6",
                  marginRight: 8,
                }}
              >
                <Text style={{ color: "#111827", fontWeight: "700" }}>Huỷ</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => createCategory()}
                disabled={isCreatingCategory}
                style={{
                  height: 40,
                  paddingHorizontal: 16,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 10,
                  backgroundColor: "#f59e0b",
                  opacity: isCreatingCategory ? 0.6 : 1,
                }}
              >
                <Text style={{ color: "white", fontWeight: "800" }}>Tạo</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Submit */}
      <View style={{ padding: 16 }}>
        <TouchableOpacity
          onPress={() => submit()}
          disabled={isPending}
          style={{
            height: 48,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#f59e0b",
            opacity: isPending ? 0.6 : 1,
          }}
        >
          <Text style={{ color: "white", fontWeight: "800" }}>
            Nhập khoản {type === "EXPENSE" ? "chi" : "thu"}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

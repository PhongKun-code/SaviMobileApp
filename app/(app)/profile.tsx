import { useAuthStore } from "@/store/auth";
import { useRouter } from "expo-router";
import React from "react";
import { Image, ScrollView, Text, TouchableOpacity, View } from "react-native";

export default function Profile() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const router = useRouter();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#f4f4f5" }}>
      {/* Header */}
      <View
        style={{
          paddingTop: 16,
          paddingBottom: 12,
          alignItems: "center",
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: "800" }}>
          Customer Profile
        </Text>
      </View>

      {/* Card: user */}
      <View style={{ paddingHorizontal: 16 }}>
        <View
          style={{
            backgroundColor: "white",
            borderRadius: 16,
            padding: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <Image
            source={require("../../assets/images/profile.png")}
            style={{ width: 44, height: 44, borderRadius: 22 }}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "800" }}>
              {user?.userName ?? "User"}
            </Text>
            <Text style={{ color: "#6b7280", marginTop: 2 }}>
              {user?.email ?? ""}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {}}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: "#f3f4f6",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text>📞</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Settings section */}
      <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
        <Text style={{ color: "#6b7280", marginBottom: 8 }}>Settings</Text>
        <View
          style={{ backgroundColor: "white", borderRadius: 16, padding: 6 }}
        >
          {[
            { label: "Thống kê", icon: "📇" },
            { label: "Quản lý danh mục", icon: "📍" },
            { label: "Đổi mật khẩu", icon: "🔒" },
          ].map((row, idx) => (
            <TouchableOpacity
              key={row.label}
              onPress={() => {
                if (row.label === "Thống kê") {
                  router.push("/statistics");
                } else if (row.label === "Quản lý danh mục") {
                  router.push("/(app)/categories");
                } else if (row.label === "Đổi mật khẩu") {
                  // Navigate to the forgot password screen in the auth group
                  router.push("/forgot");
                }
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 10,
                paddingVertical: 14,
                borderRadius: 12,
                backgroundColor: "#ffffff",
                marginVertical: 4,
              }}
            >
              <Text style={{ fontSize: 16, marginRight: 8 }}>{row.icon}</Text>
              <Text style={{ fontWeight: "600" }}>{row.label}</Text>
              <View style={{ flex: 1 }} />
              <Text style={{ color: "#9ca3af" }}>›</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Support section */}

      {/* Logout button */}
      <View style={{ padding: 16 }}>
        <TouchableOpacity
          onPress={logout}
          style={{
            height: 48,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#ef4444",
          }}
        >
          <Text style={{ color: "white", fontWeight: "800" }}>Logout</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

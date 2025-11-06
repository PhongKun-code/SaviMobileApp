import { getTransactionsApi, getUserApi } from "@/services/api";
import { useQuery } from "@tanstack/react-query";
import * as FileSystem from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import * as Print from "expo-print";
import { useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Dimensions,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { BarChart, PieChart } from "react-native-chart-kit";

const screenWidth = Dimensions.get("window").width;

export default function Statistics() {
  const router = useRouter();
  const [selectedPeriod, setSelectedPeriod] = useState<"monthly" | "yearly">(
    "monthly"
  );
  const [selectedTab, setSelectedTab] = useState<"expense" | "income">(
    "expense"
  );
  const [currentDate, setCurrentDate] = useState(new Date());

  const { data: userData } = useQuery({
    queryKey: ["me"],
    queryFn: async () => (await getUserApi()).data as any,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  // Get current month/year data for statistics
  const currentMonth = currentDate.toISOString().slice(0, 7); // YYYY-MM format
  const currentYear = currentDate.getFullYear().toString();

  const startOfMonth = `${currentMonth}-01`;
  const endOfMonth = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + 1,
    0
  )
    .toISOString()
    .slice(0, 10);

  const startOfYear = `${currentYear}-01-01`;
  const endOfYear = `${currentYear}-12-31`;

  // Navigation functions
  const goToPreviousPeriod = () => {
    const newDate = new Date(currentDate);
    if (selectedPeriod === "monthly") {
      newDate.setMonth(newDate.getMonth() - 1);
    } else {
      newDate.setFullYear(newDate.getFullYear() - 1);
    }
    setCurrentDate(newDate);
  };

  const goToNextPeriod = () => {
    const newDate = new Date(currentDate);
    if (selectedPeriod === "monthly") {
      newDate.setMonth(newDate.getMonth() + 1);
    } else {
      newDate.setFullYear(newDate.getFullYear() + 1);
    }
    setCurrentDate(newDate);
  };

  // Export PDF function
  const exportToPDF = async () => {
    try {
      const periodText =
        selectedPeriod === "monthly"
          ? `Tháng ${currentDate.getMonth() + 1}/${currentDate.getFullYear()}`
          : `Năm ${currentDate.getFullYear()}`;

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .title { font-size: 24px; font-weight: bold; color: #333; }
            .period { font-size: 16px; color: #666; margin-top: 10px; }
            .summary { background: #f5f5f5; padding: 20px; border-radius: 10px; margin-bottom: 30px; }
            .summary-row { display: flex; justify-content: space-between; margin-bottom: 10px; }
            .summary-label { font-weight: bold; color: #666; }
            .expense { color: #ef4444; font-weight: bold; }
            .income { color: #22c55e; font-weight: bold; }
            .net { color: #22c55e; font-weight: bold; }
            .chart-title { font-size: 18px; font-weight: bold; margin: 20px 0 10px 0; }
            .transaction-list { margin-top: 20px; }
            .transaction-item { 
              display: flex; 
              justify-content: space-between; 
              padding: 10px; 
              border-bottom: 1px solid #eee; 
            }
            .transaction-type { font-weight: bold; }
            .transaction-amount { font-weight: bold; }
            .transaction-note { color: #666; font-size: 14px; }
            .transaction-date { color: #999; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="title">Báo Cáo Thống Kê Tài Chính</div>
            <div class="period">${periodText}</div>
          </div>
          
          <div class="summary">
            <div class="summary-row">
              <span class="summary-label">Chi tiêu:</span>
              <span class="expense">-${stats.totalExpense.toLocaleString(
                "vi-VN"
              )} VND</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">Thu nhập:</span>
              <span class="income">+${stats.totalIncome.toLocaleString(
                "vi-VN"
              )} VND</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">Thu chi:</span>
              <span class="net">+${stats.netIncome.toLocaleString(
                "vi-VN"
              )} VND</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">Số giao dịch:</span>
              <span>${stats.transactionCount} giao dịch</span>
            </div>
          </div>

          <div class="chart-title">Chi Tiết Giao Dịch</div>
          <div class="transaction-list">
            ${currentItems
              .map((tx: any) => {
                const isIncome = tx.type === "INCOME";
                const amount = Number(tx.amount) || 0;
                const amountFormatted = amount.toLocaleString("vi-VN");
                const dateStr = tx.date ?? tx.createdAt ?? "";
                const formattedDate = dateStr
                  ? new Date(dateStr).toLocaleDateString("vi-VN")
                  : "";

                return `
                <div class="transaction-item">
                  <div>
                    <div class="transaction-type">${
                      isIncome ? "Thu nhập" : "Chi tiêu"
                    }</div>
                    <div class="transaction-note">${
                      tx.categoryName ?? tx.note ?? "Giao dịch"
                    }</div>
                    <div class="transaction-date">${formattedDate}</div>
                  </div>
                  <div class="transaction-amount ${
                    isIncome ? "income" : "expense"
                  }">
                    ${isIncome ? "+" : "-"}${amountFormatted} VND
                  </div>
                </div>
              `;
              })
              .join("")}
          </div>
        </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({
        html: htmlContent,
        base64: false,
      });

      // Determine filename
      const periodTextShort =
        selectedPeriod === "monthly"
          ? `${currentDate.getFullYear()}-${String(
              currentDate.getMonth() + 1
            ).padStart(2, "0")}`
          : `${currentDate.getFullYear()}`;
      const fileName = `savi-statistics-${selectedPeriod}-${periodTextShort}.pdf`;

      if (Platform.OS === "android") {
        // Prefer Storage Access Framework so user can pick a folder
        try {
          const SAF = (FileSystem as any).StorageAccessFramework;
          const perm = await SAF.requestDirectoryPermissionsAsync();
          if (perm.granted) {
            const base64 = await FileSystem.readAsStringAsync(uri, {
              encoding: (FileSystem as any).EncodingType.Base64,
            });
            const fileUri = await SAF.createFileAsync(
              perm.directoryUri,
              fileName,
              "application/pdf"
            );
            await FileSystem.writeAsStringAsync(fileUri, base64, {
              encoding: (FileSystem as any).EncodingType.Base64,
            });
            Alert.alert("Thành công", "Đã lưu file PDF vào thư mục bạn chọn.");
            return;
          }
        } catch {}
        // Fallback: try MediaLibrary to save into Downloads
        try {
          const permML = await MediaLibrary.requestPermissionsAsync();
          if (permML.status === "granted") {
            const asset = await MediaLibrary.createAssetAsync(uri);
            // Try add to Downloads album; if not exists, it will create
            await MediaLibrary.createAlbumAsync("Download", asset, false);
            Alert.alert("Thành công", "Đã lưu file PDF vào thư mục Download.");
            return;
          }
        } catch {}
        // Final fallback: share sheet
        await Sharing.shareAsync(uri, {
          UTI: "com.adobe.pdf",
          mimeType: "application/pdf",
        });
        return;
      }

      // iOS/web: use system share/save dialog
      await Sharing.shareAsync(uri, {
        UTI: "com.adobe.pdf",
        mimeType: "application/pdf",
      });
    } catch (error) {
      console.error("Error generating PDF:", error);
      Alert.alert("Lỗi", "Không thể tạo file PDF. Vui lòng thử lại.");
    }
  };

  const { data: monthlyTxData } = useQuery({
    queryKey: ["transactions-monthly-stats", userData?.userId, currentMonth],
    enabled: Boolean(userData?.userId),
    queryFn: async () =>
      (
        await getTransactionsApi(userData!.userId, {
          createdAtStart: startOfMonth,
          createdAtEnd: endOfMonth,
        })
      ).data as { data?: any[] } | any[],
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  const { data: yearlyTxData } = useQuery({
    queryKey: ["transactions-yearly-stats", userData?.userId, currentYear],
    enabled: Boolean(userData?.userId),
    queryFn: async () =>
      (
        await getTransactionsApi(userData!.userId, {
          createdAtStart: startOfYear,
          createdAtEnd: endOfYear,
        })
      ).data as { data?: any[] } | any[],
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  const monthlyItems: any[] = Array.isArray(monthlyTxData)
    ? (monthlyTxData as any[])
    : (monthlyTxData as any)?.data ?? [];

  const yearlyItems: any[] = Array.isArray(yearlyTxData)
    ? (yearlyTxData as any[])
    : (yearlyTxData as any)?.data ?? [];

  const currentItems =
    selectedPeriod === "monthly" ? monthlyItems : yearlyItems;

  // Calculate statistics
  const stats = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let transactionCount = currentItems.length;

    currentItems.forEach((tx) => {
      const amount = Number(tx.amount) || 0;
      if (tx.type === "INCOME") {
        totalIncome += amount;
      } else {
        totalExpense += amount;
      }
    });

    return {
      totalIncome,
      totalExpense,
      netIncome: totalIncome - totalExpense,
      transactionCount,
    };
  }, [currentItems]);

  // Prepare chart data
  const pieChartData = useMemo(() => {
    if (selectedTab === "expense") {
      return [
        {
          name: "Chi tiêu",
          population: stats.totalExpense,
          color: "#ef4444",
          legendFontColor: "#7F7F7F",
          legendFontSize: 15,
        },
        {
          name: "Thu nhập",
          population: stats.totalIncome,
          color: "#22c55e",
          legendFontColor: "#7F7F7F",
          legendFontSize: 15,
        },
      ];
    } else {
      return [
        {
          name: "Thu nhập",
          population: stats.totalIncome,
          color: "#22c55e",
          legendFontColor: "#7F7F7F",
          legendFontSize: 15,
        },
        {
          name: "Chi tiêu",
          population: stats.totalExpense,
          color: "#ef4444",
          legendFontColor: "#7F7F7F",
          legendFontSize: 15,
        },
      ];
    }
  }, [stats, selectedTab]);

  const barChartData = useMemo(() => {
    // Group by months for yearly view or by weeks for monthly view
    const data: { [key: string]: { income: number; expense: number } } = {};

    currentItems.forEach((tx) => {
      const date = new Date(tx.date ?? tx.createdAt ?? "");
      let key: string;

      if (selectedPeriod === "yearly") {
        key = `${date.getMonth() + 1}`;
      } else {
        const week = Math.ceil(date.getDate() / 7);
        key = `Tuần ${week}`;
      }

      if (!data[key]) {
        data[key] = { income: 0, expense: 0 };
      }

      const amount = Number(tx.amount) || 0;
      if (tx.type === "INCOME") {
        data[key].income += amount;
      } else {
        data[key].expense += amount;
      }
    });

    const labels = Object.keys(data).sort();
    const incomeData = labels.map((label) => data[label].income);
    const expenseData = labels.map((label) => data[label].expense);

    return {
      labels,
      datasets: [
        {
          data: selectedTab === "income" ? incomeData : expenseData,
          color: (opacity = 1) =>
            selectedTab === "income"
              ? `rgba(34, 197, 94, ${opacity})`
              : `rgba(239, 68, 68, ${opacity})`,
        },
      ],
    };
  }, [currentItems, selectedPeriod, selectedTab]);

  const chartConfig = {
    backgroundColor: "#ffffff",
    backgroundGradientFrom: "#ffffff",
    backgroundGradientTo: "#ffffff",
    decimalPlaces: 0,
    color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
    style: {
      borderRadius: 16,
    },
    propsForDots: {
      r: "6",
      strokeWidth: "2",
      stroke: "#ffa726",
    },
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#f4f4f5" }}>
      {/* Header */}
      <View
        style={{
          paddingTop: 54,
          paddingBottom: 16,
          paddingHorizontal: 16,
          backgroundColor: "#34d399",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: "white", fontSize: 18 }}>←</Text>
        </TouchableOpacity>

        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity
            onPress={() => setSelectedPeriod("monthly")}
            style={{
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 20,
              backgroundColor:
                selectedPeriod === "monthly"
                  ? "#f97316"
                  : "rgba(255,255,255,0.2)",
            }}
          >
            <Text style={{ color: "white", fontWeight: "600" }}>
              Hàng Tháng
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setSelectedPeriod("yearly")}
            style={{
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 20,
              backgroundColor:
                selectedPeriod === "yearly"
                  ? "#f97316"
                  : "rgba(255,255,255,0.2)",
              marginLeft: 8,
            }}
          >
            <Text style={{ color: "white", fontWeight: "600" }}>Hàng Năm</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={exportToPDF}>
          <Text style={{ color: "white", fontSize: 18 }}>Xuất file</Text>
        </TouchableOpacity>
      </View>

      {/* Date Navigation */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 12,
          backgroundColor: "white",
        }}
      >
        <TouchableOpacity onPress={goToPreviousPeriod}>
          <Text style={{ fontSize: 18 }}>‹</Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 16, fontWeight: "600" }}>
          {selectedPeriod === "monthly"
            ? `${currentDate.getMonth() + 1}/${currentDate.getFullYear()} (01/${
                currentDate.getMonth() + 1
              }-${new Date(
                currentDate.getFullYear(),
                currentDate.getMonth() + 1,
                0
              ).getDate()}/${currentDate.getMonth() + 1})`
            : `${currentDate.getFullYear()} (01/01-31/12)`}
        </Text>
        <TouchableOpacity onPress={goToNextPeriod}>
          <Text style={{ fontSize: 18 }}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Financial Summary */}
      <View
        style={{
          backgroundColor: "white",
          paddingHorizontal: 16,
          paddingVertical: 16,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            marginBottom: 8,
          }}
        >
          <View>
            <Text style={{ color: "#6b7280", fontSize: 14 }}>Chi tiêu</Text>
            <Text style={{ color: "#ef4444", fontSize: 18, fontWeight: "800" }}>
              -{stats.totalExpense.toLocaleString("vi-VN")} VND
            </Text>
          </View>
          <View>
            <Text style={{ color: "#6b7280", fontSize: 14 }}>Thu nhập</Text>
            <Text style={{ color: "#22c55e", fontSize: 18, fontWeight: "800" }}>
              +{stats.totalIncome.toLocaleString("vi-VN")} VND
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ color: "#6b7280", fontSize: 14 }}>Thu chi</Text>
          <Text style={{ color: "#22c55e", fontSize: 18, fontWeight: "800" }}>
            +{stats.netIncome.toLocaleString("vi-VN")} VND
          </Text>
        </View>
      </View>

      {/* Chart Tabs */}
      <View
        style={{
          flexDirection: "row",
          backgroundColor: "white",
          paddingHorizontal: 16,
        }}
      >
        <TouchableOpacity
          onPress={() => setSelectedTab("expense")}
          style={{
            flex: 1,
            paddingVertical: 12,
            borderBottomWidth: selectedTab === "expense" ? 2 : 0,
            borderBottomColor: "#f97316",
            alignItems: "center",
          }}
        >
          <Text
            style={{
              color: selectedTab === "expense" ? "#f97316" : "#6b7280",
              fontWeight: "600",
            }}
          >
            Chi tiêu
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setSelectedTab("income")}
          style={{
            flex: 1,
            paddingVertical: 12,
            borderBottomWidth: selectedTab === "income" ? 2 : 0,
            borderBottomColor: "#f97316",
            alignItems: "center",
          }}
        >
          <Text
            style={{
              color: selectedTab === "income" ? "#f97316" : "#6b7280",
              fontWeight: "600",
            }}
          >
            Thu nhập
          </Text>
        </TouchableOpacity>
      </View>

      {/* Charts */}
      <View style={{ backgroundColor: "white", paddingVertical: 16 }}>
        {/* Pie Chart */}
        <View style={{ alignItems: "center", marginBottom: 24 }}>
          <Text style={{ fontSize: 16, fontWeight: "600", marginBottom: 16 }}>
            Phân bổ {selectedTab === "expense" ? "chi tiêu" : "thu nhập"}
          </Text>
          <PieChart
            data={pieChartData}
            width={screenWidth - 32}
            height={220}
            chartConfig={chartConfig}
            accessor="population"
            backgroundColor="transparent"
            paddingLeft="0"
            center={[10, 10]}
            absolute
          />
        </View>

        {/* Bar Chart */}
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontSize: 16, fontWeight: "600", marginBottom: 16 }}>
            Xu hướng {selectedTab === "expense" ? "chi tiêu" : "thu nhập"}
          </Text>
          <BarChart
            data={barChartData}
            width={screenWidth - 32}
            height={220}
            chartConfig={chartConfig}
            verticalLabelRotation={30}
            showValuesOnTopOfBars
            fromZero
            yAxisLabel=""
            yAxisSuffix=""
          />
        </View>
      </View>
    </ScrollView>
  );
}

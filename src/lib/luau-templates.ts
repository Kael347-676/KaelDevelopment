export type InvalidLicenseAction = "kick" | "destroy" | "kick_and_destroy";

export interface LicenseScriptOptions {
  baseUrl: string;
  assetCode: string;
  assetName: string;
  allowInStudio?: boolean;
  actionOnInvalid?: InvalidLicenseAction;
  kickMessage?: string;
  recheckIntervalSec?: number;
}

function escapeLuaString(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, "\\n");
}

export function generateLicenseValidatorLuau(opts: LicenseScriptOptions): string {
  const baseUrl = opts.baseUrl.replace(/\/$/, "");
  const allowStudio = opts.allowInStudio ?? true;
  const assetCode = (opts.assetCode || "saweria-system").trim().toLowerCase();
  const action = opts.actionOnInvalid || "kick";
  const kickMsg = escapeLuaString(
    (
      opts.kickMessage ||
      "Map ini menggunakan sistem/asset KaelDevelopment tanpa lisensi resmi! Hubungi owner map."
    ).trim()
  );
  const recheckSec = Math.max(0, opts.recheckIntervalSec ?? 300);

  return `--[[
  BloxBridge Universal License Guard — AUTO-KICK (TANPA LICENSE KEY!)
  Asset: ${opts.assetName || "My Roblox Asset"}
  Kode Produk: ${assetCode}

  Cara pasang (Plug & Play):
  1. Buat Script (BUKAN LocalScript) di ServerScriptService bernama "LicenseGuard"
  2. Tempel seluruh kode ini ke dalamnya
  3. Aktifkan Game Settings -> Security -> Allow HTTP Requests = ON

  Cara kerja:
  - Script ini UNIVERSAL (sama untuk semua pembeli, tidak perlu ganti key)
  - Saat map yang sudah di-PUBLISH menyala, otomatis cek Akun Roblox pemilik map
    (termasuk otomatis cek Owner Community/Group jika map berada di Community!)
  - Jika tidak punya lisensi / lisensi dicabut -> otomatis KICK semua player yang masuk!
]]

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local CONFIG = {
	VERIFY_URL = "${baseUrl}/api/license/verify",
	ASSET_CODE = "${assetCode}", -- Samakan dengan Kode Produk di dashboard
	ALLOW_IN_STUDIO = ${allowStudio ? "true" : "false"}, -- true = tidak nge-kick saat edit/tes di Roblox Studio
	ACTION_ON_INVALID = "${action}", -- "kick" | "destroy" | "kick_and_destroy"
	KICK_MESSAGE = "${kickMsg}",
	TARGET_FOLDER_TO_DESTROY = "", -- Opsional (untuk mode destroy): nama folder/model di Workspace atau ServerScriptService
	RECHECK_INTERVAL_SECONDS = ${recheckSec}, -- Cek ulang berkala (0 = cek sekali saat server start)
	FAIL_OPEN_ON_NETWORK_ERROR = false, -- false = tetap kunci jika HTTP Requests dimatikan
}

local isLicensed: boolean? = nil
local denyReason = "Akun Roblox pemilik map belum terdaftar lisensi."

local function kickPlayer(player: Player)
	local fullMsg = CONFIG.KICK_MESSAGE
	if denyReason ~= "" then
		fullMsg ..= "\\n\\n[Detail] " .. denyReason
	end
	pcall(function()
		player:Kick(fullMsg)
	end)
end

local function destroyProtectedAsset()
	if CONFIG.TARGET_FOLDER_TO_DESTROY == "" then
		return
	end
	for _, container in ipairs({ workspace, game:GetService("ServerScriptService"), game:GetService("ReplicatedStorage") }) do
		local target = container:FindFirstChild(CONFIG.TARGET_FOLDER_TO_DESTROY)
		if target then
			pcall(function()
				target:Destroy()
			end)
		end
	end
end

local function enforceInvalidLicense(reason: string)
	isLicensed = false
	denyReason = reason
	warn("[LicenseGuard] LISENSI TIDAK VALID:", reason)

	if CONFIG.ACTION_ON_INVALID == "destroy" or CONFIG.ACTION_ON_INVALID == "kick_and_destroy" then
		destroyProtectedAsset()
	end

	if CONFIG.ACTION_ON_INVALID == "kick" or CONFIG.ACTION_ON_INVALID == "kick_and_destroy" then
		for _, player in ipairs(Players:GetPlayers()) do
			kickPlayer(player)
		end
	end
end

-- Setiap player baru yang masuk saat map tidak berlisensi langsung di-kick
Players.PlayerAdded:Connect(function(player)
	if isLicensed == false and (CONFIG.ACTION_ON_INVALID == "kick" or CONFIG.ACTION_ON_INVALID == "kick_and_destroy") then
		kickPlayer(player)
	end
end)

local function verifyLicense(): (boolean, string)
	if CONFIG.ALLOW_IN_STUDIO and RunService:IsStudio() then
		print("[LicenseGuard] Mode Studio aktif — melewati auto-kick.")
		isLicensed = true
		return true, "Studio Bypass"
	end

	local creatorType = if game.CreatorType == Enum.CreatorType.Group then "Group" else "User"

	local payload = {
		assetCode = CONFIG.ASSET_CODE,
		creatorId = tostring(game.CreatorId),
		creatorType = creatorType,
		universeId = tostring(game.GameId),
		placeId = tostring(game.PlaceId),
		jobId = tostring(game.JobId),
	}

	local ok, response = pcall(function()
		return HttpService:RequestAsync({
			Url = CONFIG.VERIFY_URL,
			Method = "POST",
			Headers = {
				["Content-Type"] = "application/json",
			},
			Body = HttpService:JSONEncode(payload),
		})
	end)

	if not ok then
		local errMsg = "Gagal menghubungi server lisensi (pastikan Allow HTTP Requests = ON)"
		if CONFIG.FAIL_OPEN_ON_NETWORK_ERROR then
			warn("[LicenseGuard] Fail-open aktif:", response)
			isLicensed = true
			return true, "Network Fail-Open"
		end
		enforceInvalidLicense(errMsg)
		return false, errMsg
	end

	local decodeOk, data = pcall(function()
		return HttpService:JSONDecode(response.Body)
	end)

	if not decodeOk or type(data) ~= "table" then
		local errMsg = "Respons server lisensi tidak valid"
		enforceInvalidLicense(errMsg)
		return false, errMsg
	end

	if data.valid == true then
		isLicensed = true
		print(("[LicenseGuard] LISENSI VALID — %s (%s)"):format(
			tostring(data.assetName or CONFIG.ASSET_CODE),
			tostring(data.reason or "OK")
		))
		return true, tostring(data.reason or "Valid")
	end

	local reason = tostring(data.reason or "Akun Roblox ini tidak memiliki lisensi resmi.")
	enforceInvalidLicense(reason)
	return false, reason
end

-- Jalankan pengecekan langsung saat server map menyala
task.spawn(function()
	verifyLicense()

	-- Cek ulang berkala: jika lisensi dicabut di dashboard saat map berjalan, server langsung kick!
	if CONFIG.RECHECK_INTERVAL_SECONDS > 0 then
		while true do
			task.wait(CONFIG.RECHECK_INTERVAL_SECONDS)
			verifyLicense()
		end
	end
end)
`;
}

export interface SaweriaScriptOptions {
  baseUrl: string;
  bridgeId: string;
  pollToken: string;
  messagingTopic: string;
  deliveryMode: "both" | "open_cloud" | "polling";
  pollIntervalSec?: number;
}

export function generateSaweriaServerLuau(opts: SaweriaScriptOptions): string {
  const baseUrl = opts.baseUrl.replace(/\/$/, "");
  const enableOpenCloud =
    opts.deliveryMode === "both" || opts.deliveryMode === "open_cloud";
  const enablePolling =
    opts.deliveryMode === "both" || opts.deliveryMode === "polling";
  const pollInterval = opts.pollIntervalSec ?? 5;

  return `--[[
  BloxBridge Saweria -> Roblox Server Receiver
  Letakkan sebagai Script di ServerScriptService bernama "SaweriaReceiver"
  Mode aktif: ${opts.deliveryMode.toUpperCase()}
  Pastikan Game Settings -> Security -> Allow HTTP Requests = ON
]]

local HttpService = game:GetService("HttpService")
local MessagingService = game:GetService("MessagingService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local CONFIG = {
	POLL_URL = "${baseUrl}/api/saweria/poll/${opts.bridgeId}",
	POLL_TOKEN = "${opts.pollToken}",
	MESSAGING_TOPIC = "${opts.messagingTopic || "SaweriaDonation"}",
	ENABLE_OPEN_CLOUD = ${enableOpenCloud ? "true" : "false"},
	ENABLE_POLLING = ${enablePolling ? "true" : "false"},
	POLL_INTERVAL_SECONDS = ${pollInterval},
}

-- Buat RemoteEvent secara otomatis di ReplicatedStorage
local remoteEvent = ReplicatedStorage:FindFirstChild("SaweriaDonationEvent")
if not remoteEvent then
	remoteEvent = Instance.new("RemoteEvent")
	remoteEvent.Name = "SaweriaDonationEvent"
	remoteEvent.Parent = ReplicatedStorage
end

-- Deduplikasi agar donasi tidak pernah tampil 2x (penting saat mode Open Cloud + Polling aktif bersamaan)
local seenDonations: { [string]: number } = {}
local function markAndCheckDuplicate(donationId: string): boolean
	if not donationId or donationId == "" then
		return false
	end
	if seenDonations[donationId] then
		return true
	end
	seenDonations[donationId] = os.time()

	-- Bersihkan cache lama (> 10 menit)
	local now = os.time()
	for id, ts in pairs(seenDonations) do
		if now - ts > 600 then
			seenDonations[id] = nil
		end
	end
	return false
end

local function broadcastDonation(data: { [string]: any })
	local donationId = tostring(data.id or "")
	if markAndCheckDuplicate(donationId) then
		return
	end

	local donatorName = tostring(data.donator_name or data.donatorName or "Seseorang")
	local amount = tonumber(data.amount) or 0
	local message = tostring(data.message or "")
	local isTest = data.is_test == true or data.isTest == true

	print(("[Saweria] Donasi masuk: %s - Rp %d (%s)"):format(donatorName, amount, message))

	remoteEvent:FireAllClients({
		id = donationId,
		donatorName = donatorName,
		amount = amount,
		message = message,
		isTest = isTest,
	})
end

-- 1. Mode Realtime (Roblox Open Cloud MessagingService)
if CONFIG.ENABLE_OPEN_CLOUD then
	task.spawn(function()
		local ok, err = pcall(function()
			MessagingService:SubscribeAsync(CONFIG.MESSAGING_TOPIC, function(msg)
				local decodeOk, payload = pcall(function()
					return HttpService:JSONDecode(msg.Data)
				end)
				if decodeOk and type(payload) == "table" then
					broadcastDonation(payload)
				end
			end)
		end)
		if ok then
			print("[Saweria] Terhubung ke MessagingService topic:", CONFIG.MESSAGING_TOPIC)
		else
			warn("[Saweria] Gagal subscribe MessagingService (normal jika di Studio tanpa publish):", err)
		end
	end)
end

-- 2. Mode Polling HttpService (mudah & bekerja juga di Studio!)
if CONFIG.ENABLE_POLLING then
	task.spawn(function()
		-- Mulai ambil donasi dari waktu server Roblox menyala
		local lastCursorMs = DateTime.now().UnixTimestampMillis

		print("[Saweria] Mode Polling aktif setiap " .. tostring(CONFIG.POLL_INTERVAL_SECONDS) .. " detik.")

		while true do
			local url = CONFIG.POLL_URL
				.. "?since=" .. tostring(lastCursorMs)
				.. "&token=" .. HttpService:UrlEncode(CONFIG.POLL_TOKEN)

			local ok, response = pcall(function()
				return HttpService:RequestAsync({
					Url = url,
					Method = "GET",
					Headers = {
						["Accept"] = "application/json",
					},
				})
			end)

			if ok and response.Success then
				local decodeOk, body = pcall(function()
					return HttpService:JSONDecode(response.Body)
				end)

				if decodeOk and type(body) == "table" and body.ok == true then
					if type(body.serverTimeMs) == "number" and body.serverTimeMs > lastCursorMs then
						lastCursorMs = body.serverTimeMs
					end

					if type(body.donations) == "table" then
						for _, donation in ipairs(body.donations) do
							broadcastDonation(donation)
						end
					end
				end
			elseif not ok then
				warn("[Saweria Polling] Error HTTP:", response)
			end

			task.wait(CONFIG.POLL_INTERVAL_SECONDS)
		end
	end)
end
`;
}

export function generateSaweriaClientUILuau(): string {
  return `--[[
  BloxBridge Saweria Donation Notification UI
  Letakkan sebagai LocalScript di StarterPlayer -> StarterPlayerScripts bernama "SaweriaNotificationUI"
  Otomatis membuat UI banner animasi modern + suara notifikasi!
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local SoundService = game:GetService("SoundService")

local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")
local remoteEvent = ReplicatedStorage:WaitForChild("SaweriaDonationEvent")

-- Format angka ke Rupiah (misal: 50000 -> "Rp 50.000")
local function formatRupiah(amount: number): string
	local rounded = math.floor(amount + 0.5)
	local str = tostring(rounded)
	local formatted = str:reverse():gsub("(%d%d%d)", "%1."):reverse():gsub("^%.", "")
	return "Rp " .. formatted
end

-- Buat ScreenGui
local screenGui = Instance.new("ScreenGui")
screenGui.Name = "SaweriaAlertGui"
screenGui.ResetOnSpawn = false
screenGui.IgnoreGuiInset = true
screenGui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
screenGui.Parent = playerGui

-- Kartu Notifikasi utama
local card = Instance.new("Frame")
card.Name = "DonationCard"
card.Size = UDim2.new(0, 440, 0, 118)
card.Position = UDim2.new(0.5, 0, 0, -150)
card.AnchorPoint = Vector2.new(0.5, 0)
card.BackgroundColor3 = Color3.fromRGB(15, 23, 42)
card.BackgroundTransparency = 0.08
card.BorderSizePixel = 0
card.Visible = false
card.Parent = screenGui

local corner = Instance.new("UICorner")
corner.CornerRadius = UDim.new(0, 16)
corner.Parent = card

local stroke = Instance.new("UIStroke")
stroke.Color = Color3.fromRGB(250, 204, 21) -- Emas Saweria
stroke.Thickness = 2
stroke.Transparency = 0.2
stroke.Parent = card

local gradient = Instance.new("UIGradient")
gradient.Color = ColorSequence.new({
	ColorSequenceKeypoint.new(0, Color3.fromRGB(30, 41, 59)),
	ColorSequenceKeypoint.new(1, Color3.fromRGB(15, 23, 42)),
})
gradient.Rotation = 90
gradient.Parent = card

-- Badge Header
local badge = Instance.new("TextLabel")
badge.Size = UDim2.new(1, -28, 0, 22)
badge.Position = UDim2.new(0, 14, 0, 10)
badge.BackgroundTransparency = 1
badge.Font = Enum.Font.GothamBold
badge.Text = "SAWERIA DONATION"
badge.TextColor3 = Color3.fromRGB(250, 204, 21)
badge.TextSize = 12
badge.TextXAlignment = Enum.TextXAlignment.Left
badge.Parent = card

-- Nama & Nominal
local titleLabel = Instance.new("TextLabel")
titleLabel.Size = UDim2.new(1, -28, 0, 28)
titleLabel.Position = UDim2.new(0, 14, 0, 32)
titleLabel.BackgroundTransparency = 1
titleLabel.Font = Enum.Font.GothamBlack
titleLabel.Text = "Donatur baru saja berdonasi Rp 10.000!"
titleLabel.TextColor3 = Color3.fromRGB(248, 250, 252)
titleLabel.TextSize = 18
titleLabel.TextTruncate = Enum.TextTruncate.AtEnd
titleLabel.TextXAlignment = Enum.TextXAlignment.Left
titleLabel.Parent = card

-- Pesan Donasi
local messageLabel = Instance.new("TextLabel")
messageLabel.Size = UDim2.new(1, -28, 0, 40)
messageLabel.Position = UDim2.new(0, 14, 0, 62)
messageLabel.BackgroundTransparency = 1
messageLabel.Font = Enum.Font.GothamMedium
messageLabel.Text = ""
messageLabel.TextColor3 = Color3.fromRGB(203, 213, 225)
messageLabel.TextSize = 14
messageLabel.TextWrapped = true
messageLabel.TextTruncate = Enum.TextTruncate.AtEnd
messageLabel.TextXAlignment = Enum.TextXAlignment.Left
messageLabel.TextYAlignment = Enum.TextYAlignment.Top
messageLabel.Parent = card

-- Progress Bar bawah
local progressBg = Instance.new("Frame")
progressBg.Size = UDim2.new(1, -28, 0, 4)
progressBg.Position = UDim2.new(0, 14, 1, -10)
progressBg.BackgroundColor3 = Color3.fromRGB(51, 65, 85)
progressBg.BorderSizePixel = 0
progressBg.Parent = card

local progressBgCorner = Instance.new("UICorner")
progressBgCorner.CornerRadius = UDim.new(1, 0)
progressBgCorner.Parent = progressBg

local progressFill = Instance.new("Frame")
progressFill.Size = UDim2.new(1, 0, 1, 0)
progressFill.BackgroundColor3 = Color3.fromRGB(250, 204, 21)
progressFill.BorderSizePixel = 0
progressFill.Parent = progressBg

local progressFillCorner = Instance.new("UICorner")
progressFillCorner.CornerRadius = UDim.new(1, 0)
progressFillCorner.Parent = progressFill

-- Suara notifikasi
local alertSound = Instance.new("Sound")
alertSound.SoundId = "rbxassetid://4590662766"
alertSound.Volume = 0.7
alertSound.Parent = SoundService

-- Antrean donasi agar tidak bertabrakan
local queue = {}
local isShowing = false
local DISPLAY_DURATION = 6

local function processQueue()
	if isShowing then return end
	isShowing = true

	while #queue > 0 do
		local item = table.remove(queue, 1)

		local prefix = item.isTest and "[TEST] SAWERIA DONATION" or "SAWERIA DONATION"
		badge.Text = prefix
		titleLabel.Text = string.format("%s — %s", tostring(item.donatorName or "Anonim"), formatRupiah(tonumber(item.amount) or 0))
		messageLabel.Text = (item.message and item.message ~= "") and ('"' .. tostring(item.message) .. '"') or "Terima kasih atas dukungannya!"

		card.Position = UDim2.new(0.5, 0, 0, -150)
		progressFill.Size = UDim2.new(1, 0, 1, 0)
		card.Visible = true

		pcall(function()
			alertSound:Play()
		end)

		-- Slide In
		local slideIn = TweenService:Create(
			card,
			TweenInfo.new(0.45, Enum.EasingStyle.Back, Enum.EasingDirection.Out),
			{ Position = UDim2.new(0.5, 0, 0, 56) }
		)
		slideIn:Play()
		slideIn.Completed:Wait()

		-- Countdown bar
		local drain = TweenService:Create(
			progressFill,
			TweenInfo.new(DISPLAY_DURATION, Enum.EasingStyle.Linear),
			{ Size = UDim2.new(0, 0, 1, 0) }
		)
		drain:Play()
		drain.Completed:Wait()

		-- Slide Out
		local slideOut = TweenService:Create(
			card,
			TweenInfo.new(0.35, Enum.EasingStyle.Quad, Enum.EasingDirection.In),
			{ Position = UDim2.new(0.5, 0, 0, -150) }
		)
		slideOut:Play()
		slideOut.Completed:Wait()

		card.Visible = false
		task.wait(0.35)
	end

	isShowing = false
end

remoteEvent.OnClientEvent:Connect(function(payload)
	if type(payload) ~= "table" then return end
	table.insert(queue, payload)
	task.spawn(processQueue)
end)
`;
}

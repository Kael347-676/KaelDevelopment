--[[
  BloxBridge Saweria Donation Notification UI
  Letakkan sebagai LocalScript di StarterPlayer -> StarterPlayerScripts bernama "SaweriaNotificationUI"
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local SoundService = game:GetService("SoundService")

local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")
local remoteEvent = ReplicatedStorage:WaitForChild("SaweriaDonationEvent")

local function formatRupiah(amount: number): string
	local rounded = math.floor(amount + 0.5)
	local str = tostring(rounded)
	local formatted = str:reverse():gsub("(%d%d%d)", "%1."):reverse():gsub("^%.", "")
	return "Rp " .. formatted
end

local screenGui = Instance.new("ScreenGui")
screenGui.Name = "SaweriaAlertGui"
screenGui.ResetOnSpawn = false
screenGui.IgnoreGuiInset = true
screenGui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
screenGui.Parent = playerGui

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
stroke.Color = Color3.fromRGB(250, 204, 21)
stroke.Thickness = 2
stroke.Transparency = 0.2
stroke.Parent = card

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

local titleLabel = Instance.new("TextLabel")
titleLabel.Size = UDim2.new(1, -28, 0, 28)
titleLabel.Position = UDim2.new(0, 14, 0, 32)
titleLabel.BackgroundTransparency = 1
titleLabel.Font = Enum.Font.GothamBlack
titleLabel.Text = ""
titleLabel.TextColor3 = Color3.fromRGB(248, 250, 252)
titleLabel.TextSize = 18
titleLabel.TextTruncate = Enum.TextTruncate.AtEnd
titleLabel.TextXAlignment = Enum.TextXAlignment.Left
titleLabel.Parent = card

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

local alertSound = Instance.new("Sound")
alertSound.SoundId = "rbxassetid://4590662766"
alertSound.Volume = 0.7
alertSound.Parent = SoundService

local queue = {}
local isShowing = false
local DISPLAY_DURATION = 6

local function processQueue()
	if isShowing then return end
	isShowing = true

	while #queue > 0 do
		local item = table.remove(queue, 1)

		badge.Text = item.isTest and "[TEST] SAWERIA DONATION" or "SAWERIA DONATION"
		titleLabel.Text = string.format("%s — %s", tostring(item.donatorName or "Anonim"), formatRupiah(tonumber(item.amount) or 0))
		messageLabel.Text = (item.message and item.message ~= "") and ('"' .. tostring(item.message) .. '"') or "Terima kasih atas dukungannya!"

		card.Position = UDim2.new(0.5, 0, 0, -150)
		progressFill.Size = UDim2.new(1, 0, 1, 0)
		card.Visible = true

		pcall(function() alertSound:Play() end)

		local slideIn = TweenService:Create(card, TweenInfo.new(0.45, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Position = UDim2.new(0.5, 0, 0, 56) })
		slideIn:Play()
		slideIn.Completed:Wait()

		local drain = TweenService:Create(progressFill, TweenInfo.new(DISPLAY_DURATION, Enum.EasingStyle.Linear), { Size = UDim2.new(0, 0, 1, 0) })
		drain:Play()
		drain.Completed:Wait()

		local slideOut = TweenService:Create(card, TweenInfo.new(0.35, Enum.EasingStyle.Quad, Enum.EasingDirection.In), { Position = UDim2.new(0.5, 0, 0, -150) })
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

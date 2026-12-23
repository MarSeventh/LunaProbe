import DeleteDialog from "@/components/DeleteDialog";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  Box,
  Flex,
  Heading,
  Text,
  TextField,
  Container,
  TextArea,
} from "@radix-ui/themes";
import LoadingSpinner from "../../components/LoadingSpinner";

import {
  Button,
  Card,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  Select,
  SelectItem,
  SelectTrigger,
  SelectContent,
  SelectValue,
  Switch,
} from "@/components/ui";

import { PlusIcon } from "@radix-ui/react-icons";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Globe, Server } from "lucide-react";
import {
  getNotificationConfig,
  getRenewalRules,
  saveRenewalRules,
  saveNotificationSettings,
  createNotificationChannel,
  updateNotificationChannel,
  deleteNotificationChannel,
  createNotificationTemplate,
  updateNotificationTemplate,
  deleteNotificationTemplate,
  NotificationSettings as ApiNotificationSettings,
} from "../../api/notifications";
import type {
  NotificationChannel as ApiNotificationChannel,
  NotificationTemplate as ApiNotificationTemplate,
} from "../../types/notification";
import NotificationFields from "@/components/NotificationFields";
import ReminderScheduleFields from "@/components/ReminderScheduleFields";
import { defaultSchedule, type RenewalRules } from "@/lib/renewal";

const defaultReminderText = "${name} · ${due} · ${remaining}\n${region} · ${provider} · ${price} / ${cycle} · ${auto}";

const NotificationsConfig = () => {
  // 状态管理
  const [channels, setChannels] = useState<ApiNotificationChannel[]>([]);
  const [templates, setTemplates] = useState<ApiNotificationTemplate[]>([]);
  const [settings, setSettings] = useState<ApiNotificationSettings | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("global");
  const [savedRenewal, setSavedRenewal] = useState<RenewalRules>();
  const [renewalDraft, setRenewalDraft] = useState<RenewalRules>();
  const renewal = renewalDraft ?? savedRenewal;
  const activeChannels = channels.filter(channel => channel.enabled);

  // 渠道管理状态
  const [isAddChannelOpen, setIsAddChannelOpen] = useState(false);
  const [isEditChannelOpen, setIsEditChannelOpen] = useState(false);
  const [isDeleteChannelOpen, setIsDeleteChannelOpen] = useState(false);
  const [selectedChannelId, setSelectedChannelId] = useState<number | null>(
    null
  );
  const [channelForm, setChannelForm] = useState({
    name: "",
    type: "telegram",
    config: {
      botToken: "",
      chatId: "",
      apiKey: "",
      from: "",
      to: "",
      webhookUrl: "",
    },
    enabled: true,
  });
  const [channelFormErrors, setChannelFormErrors] = useState({
    name: "",
    botToken: "",
    chatId: "",
    apiKey: "",
    from: "",
    to: "",
    webhookUrl: "",
  });

  // 模板管理状态
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [isDeleteTemplateOpen, setIsDeleteTemplateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] =
    useState<ApiNotificationTemplate | null>(null);
  const [templateForm, setTemplateForm] = useState({
    name: "",
    type: "monitor",
    subject: "",
    content: "",
  });

  const contentTextAreaRef = useRef<HTMLTextAreaElement>(null);

  const { t, i18n } = useTranslation();
  const language = i18n.language.startsWith("en") ? "en" : "zh";

  // 模板变量
  const templateVariables = [
    { value: "${name}", key: "name" },
    { value: "${status}", key: "status" },
    { value: "${previous_status}", key: "previous_status" },
    { value: "${time}", key: "time" },
    { value: "${url}", key: "url" },
    { value: "${response_time}", key: "response_time" },
    { value: "${status_code}", key: "status_code" },
    { value: "${expected_status}", key: "expected_status" },
    { value: "${error}", key: "error" },
    { value: "${details}", key: "details" },
    { value: "${hostname}", key: "hostname" },
    { value: "${ip_addresses}", key: "ip_addresses" },
    { value: "${os}", key: "os" },
  ];

  useEffect(() => {
    let active = true;
    getRenewalRules().then(rules => {
      if (active) setSavedRenewal(rules ?? {
        ...defaultSchedule, enabled: false, template: "", language: "zh",
      });
    }).catch(() => { if (active) toast.error(t("notifications.fetch.error")); });
    return () => { active = false; };
  }, [t]);

  // 加载所有配置数据
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const configResponse = await getNotificationConfig();

      if (configResponse.success && configResponse.data) {
        setChannels(configResponse.data.channels);
        setTemplates(configResponse.data.templates);
        const loaded = configResponse.data;
        setSettings(previous => previous ?? loaded.settings);
      } else {
        console.error("获取通知配置失败:", configResponse.message);
        toast.error(t("notifications.fetch.error"));
      }
    } catch (error) {
      console.error("加载通知设置失败", error);
      toast.error(t("notifications.fetch.error"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async () => {
    if (!settings || saving) return;
    const activeIds = new Set(activeChannels.map(channel => channel.id));
    if ([settings.monitors, settings.agents].some(rules =>
      rules.enabled && !rules.channels.some(id => activeIds.has(id)))) {
      toast.error(t("notifications.channels.selectChannels"));
      return;
    }
    setSaving(true);
    try {
      const rules: RenewalRules | undefined = renewalDraft && { ...renewalDraft, language };
      await saveNotificationSettings(settings, rules);
      if (rules) {
        setSavedRenewal(rules);
        setRenewalDraft(undefined);
      }
      toast.success(t("notifications.save.success"));
    } catch {
      toast.error(t("notifications.save.error"));
    } finally {
      setSaving(false);
    }
  };

  // 打开新增渠道对话框
  const handleAddChannelClick = () => {
    setChannelForm({
      name: "",
      type: "telegram",
      config: {
        botToken: "",
        chatId: "",
        apiKey: "",
        from: "",
        to: "",
        webhookUrl: "",
      },
      enabled: true,
    });
    setChannelFormErrors({
      name: "",
      botToken: "",
      chatId: "",
      apiKey: "",
      from: "",
      to: "",
      webhookUrl: "",
    });
    setIsAddChannelOpen(true);
  };

  // 打开编辑渠道对话框
  const handleEditChannelClick = (channel: ApiNotificationChannel) => {
    if (channel.id === undefined || channel.id === null) {
      console.error("无效的渠道ID:", channel.id);
      toast.error(t("notifications.channels.invalidId"));
      return;
    }

    setSelectedChannelId(channel.id);

    let rawConfig: unknown = channel.config;
    if (typeof rawConfig === "string") {
      try {
        rawConfig = JSON.parse(rawConfig);
      } catch (e) {
        console.error(`解析渠道类型${channel.type}的配置失败:`, e);
        rawConfig = {};
      }
    }

    const normalizedConfig =
      rawConfig && typeof rawConfig === "object" && !Array.isArray(rawConfig)
        ? (rawConfig as Record<string, unknown>)
        : {};

    const readString = (value: unknown) =>
      typeof value === "string" ? value : "";

    setChannelForm({
      name: channel.name,
      type: channel.type,
      config: {
        botToken: readString(normalizedConfig.botToken),
        chatId: readString(normalizedConfig.chatId),
        apiKey: readString(normalizedConfig.apiKey),
        from: readString(normalizedConfig.from),
        to: readString(normalizedConfig.to),
        webhookUrl: readString(normalizedConfig.webhookUrl),
      },
      enabled: channel.enabled,
    });
    setChannelFormErrors({
      name: "",
      botToken: "",
      chatId: "",
      apiKey: "",
      from: "",
      to: "",
      webhookUrl: "",
    });
    setIsEditChannelOpen(true);
  };

  // 打开删除渠道对话框
  const handleDeleteChannelClick = (channelId: number) => {
    if (channelId === undefined || channelId === null) {
      console.error("无效的渠道ID:", channelId);
      toast.error(t("notifications.channels.invalidId"));
      return;
    }

    setSelectedChannelId(channelId);
    setIsDeleteChannelOpen(true);
  };

  // 验证渠道表单
  const validateChannelForm = (): boolean => {
    const errors = {
      name: "",
      botToken: "",
      chatId: "",
      apiKey: "",
      from: "",
      to: "",
      webhookUrl: "",
    };

    let isValid = true;

    if (!channelForm.name.trim()) {
      errors.name = t("notifications.channels.errors.nameRequired");
      isValid = false;
    }

    if (channelForm.type === "telegram") {
      if (!channelForm.config.botToken.trim()) {
        errors.botToken = t("notifications.channels.errors.botTokenRequired");
        isValid = false;
      }
      if (!channelForm.config.chatId.trim()) {
        errors.chatId = t("notifications.channels.errors.chatIdRequired");
        isValid = false;
      }
    }

    if (channelForm.type === "resend") {
      if (!channelForm.config.apiKey.trim()) {
        errors.apiKey = t("notifications.channels.errors.apiKeyRequired");
        isValid = false;
      }
      if (!channelForm.config.from.trim()) {
        errors.from = t("notifications.channels.errors.fromRequired");
        isValid = false;
      }
      if (!channelForm.config.to.trim()) {
        errors.to = t("notifications.channels.errors.toRequired");
        isValid = false;
      }
    }

    if (channelForm.type === "feishu" || channelForm.type === "wecom") {
      if (!channelForm.config.webhookUrl.trim()) {
        errors.webhookUrl = t(
          "notifications.channels.errors.webhookUrlRequired"
        );
        isValid = false;
      }
    }

    setChannelFormErrors(errors);
    return isValid;
  };

  // 保存渠道
  const handleSaveChannel = async () => {
    if (!validateChannelForm()) return;

    setSaving(true);
    try {
      const channelData = {
        name: channelForm.name,
        type: channelForm.type,
        enabled: channelForm.enabled,
        config: channelForm.config, // 直接传递对象
      };

      if (isEditChannelOpen && selectedChannelId !== null) {
        const response = await updateNotificationChannel(
          selectedChannelId,
          channelData
        );
        if (response.success) {
          toast.success(t("notifications.channels.updateSuccess"));
          await loadData();
          setIsEditChannelOpen(false);
        } else {
          toast.error(t("notifications.channels.saveError"));
        }
      } else {
        const response = await createNotificationChannel(channelData);
        if (response.success) {
          toast.success(t("notifications.channels.createSuccess"));
          await loadData();
          setIsAddChannelOpen(false);
        } else {
          toast.error(t("notifications.channels.saveError"));
        }
      }
    } catch (error) {
      toast.error(t("notifications.channels.saveError"));
    } finally {
      setSaving(false);
    }
  };

  // 确认删除渠道
  const handleConfirmDeleteChannel = async () => {
    if (selectedChannelId === null) return;
    setSaving(true);
    try {
      const response = await deleteNotificationChannel(selectedChannelId);
      if (response.success) {
        toast.success(t("notifications.channels.deleteSuccess"));
        setSettings(previous => {
          if (!previous) return null;
          const keep = (id: number) => id !== selectedChannelId;
          return {
            monitors: { ...previous.monitors, channels: previous.monitors.channels.filter(keep) },
            agents: { ...previous.agents, channels: previous.agents.channels.filter(keep) },
          };
        });
        await loadData();
      } else {
        toast.error(t("notifications.channels.deleteError"));
      }
      setIsDeleteChannelOpen(false);
    } catch (error) {
      toast.error(t("notifications.channels.deleteError"));
    } finally {
      setSaving(false);
    }
  };

  // 模板操作
  const handleAddTemplateClick = () => {
    setSelectedTemplate(null);
    setTemplateForm({
      name: "",
      type: "monitor",
      subject: "",
      content: "",
    });
    setIsTemplateDialogOpen(true);
  };

  const handleEditTemplateClick = (template: ApiNotificationTemplate) => {
    setSelectedTemplate(template);
    setTemplateForm({
      name: template.name,
      type: template.type,
      subject: template.subject,
      content: template.content,
    });
    setIsTemplateDialogOpen(true);
  };

  const handleDeleteTemplateClick = (template: ApiNotificationTemplate) => {
    setSelectedTemplate(template);
    setIsDeleteTemplateOpen(true);
  };

  // 保存模板
  const handleSaveTemplate = async () => {
    setSaving(true);
    try {
      if (!selectedTemplate && templateForm.type === "renewal" && savedRenewal) {
        // 编辑模板时只提交已保存的规则，不提交其他标签页里的草稿。
        const content = templateForm.content.trim();
        const template = content === defaultReminderText ? "" : content;
        const next = { ...savedRenewal, template, language } satisfies RenewalRules;
        await saveRenewalRules(next);
        setSavedRenewal(next);
        setRenewalDraft(draft => draft && { ...draft, template });
        toast.success(t("notifications.templates.updateSuccess"));
      } else if (selectedTemplate) {
        // 更新模板
        const response = await updateNotificationTemplate(
          selectedTemplate.id,
          templateForm
        );
        if (response.success) {
          toast.success(t("notifications.templates.updateSuccess"));
          await loadData();
        } else {
          toast.error(t("notifications.templates.updateError"));
        }
      } else {
        // 创建新模板
        const response = await createNotificationTemplate({
          ...templateForm,
          isDefault: false,
        });
        if (response.success) {
          toast.success(t("notifications.templates.createSuccess"));
          await loadData();
        } else {
          toast.error(t("notifications.templates.createError"));
        }
      }
      setIsTemplateDialogOpen(false);
    } catch (error) {
      toast.error(t("notifications.save.error"));
    } finally {
      setSaving(false);
    }
  };

  // 确认删除模板
  const handleConfirmDeleteTemplate = async () => {
    if (!selectedTemplate) return;
    setSaving(true);
    try {
      const response = await deleteNotificationTemplate(selectedTemplate.id);
      if (response.success) {
        toast.success(t("notifications.templates.deleteSuccess"));
        await loadData();
      } else {
        toast.error(t("notifications.templates.deleteError"));
      }
      setIsDeleteTemplateOpen(false);
    } catch (error) {
      toast.error(t("notifications.templates.deleteError"));
    } finally {
      setSaving(false);
    }
  };

  // 插入模板变量
  const insertVariable = (variable: string) => {
    if (contentTextAreaRef.current) {
      const start = contentTextAreaRef.current.selectionStart;
      const end = contentTextAreaRef.current.selectionEnd;
      const text = contentTextAreaRef.current.value;
      const newText = text.substring(0, start) + variable + text.substring(end);
      if (contentTextAreaRef.current.maxLength > 0 && newText.length > contentTextAreaRef.current.maxLength) return;
      setTemplateForm({ ...templateForm, content: newText });
      contentTextAreaRef.current.focus();
    }
  };

  // 渲染渠道Tab
  const renderChannelsTab = () => {
    if (!settings) return <Flex justify="center" py="4"><LoadingSpinner /></Flex>;

    return (
      <Flex direction="column" gap="2">
        <Text className="text-sm text-muted-foreground">
          {t("notifications.channels.tabDescription")}
        </Text>

        <Box p="2">
          <Flex justify="between" align="center" wrap="wrap" gap="2" mb="2">
            <Text className="text-lg">{t("notifications.channels.title")}</Text>
            <Button
              className="ml-auto"
              variant="secondary"
              onClick={handleAddChannelClick}
            >
              <PlusIcon width="16" height="16" />
              {t("notifications.channels.add")}
            </Button>
          </Flex>

          <Box>
            <Flex py="2" direction="column" gap="2">
              <Text className="text-muted-foreground mb-3">
                {t("notifications.channels.description")}
              </Text>

              {channels.length === 0 ? (
                <Text color="gray">
                  {t("notifications.channels.noChannels")}
                </Text>
              ) : (
                <Flex direction="column" gap="2">
                  {channels.map((channel) => (
                    <Card key={channel.id} className="px-2">
                      <Flex justify="between" align="center" wrap="wrap" gap="2">
                        <Flex direction="column" gap="1" className="grow">
                          <Flex gap="2" align="center" className="break-all">
                            <Text className="text-lg">{channel.name}</Text>
                          </Flex>
                          <Text className="text-xs text-muted-foreground">
                            {t(`notifications.channels.type.${channel.type}`)}
                          </Text>
                        </Flex>
                        <Flex gap="2">
                          <Button
                            variant="secondary"
                            className="ml-auto"
                            onClick={() => handleEditChannelClick(channel)}
                          >
                            {t("common.edit")}
                          </Button>
                          <Button
                            className="ml-auto"
                            variant="secondary"
                            onClick={() => handleDeleteChannelClick(channel.id)}
                          >
                            {t("common.delete")}
                          </Button>
                        </Flex>
                      </Flex>
                    </Card>
                  ))}
                </Flex>
              )}
            </Flex>
          </Box>
        </Box>
      </Flex>
    );
  };

  // 渲染模板Tab
  const renderTemplatesTab = () => {
    if (!settings) return <Flex justify="center" py="4"><LoadingSpinner /></Flex>;

    return (
      <Flex direction="column" gap="2">
        <Box>
          <Flex justify="between" align="center" wrap="wrap" gap="2" mb="3">
            <Heading size="3">{t("notifications.templates.title")}</Heading>
            <Button variant="secondary" onClick={handleAddTemplateClick}>
              <PlusIcon width="16" height="16" />
              {t("notifications.templates.add")}
            </Button>
          </Flex>

          <Box>
            {!savedRenewal && templates.length === 0 ? (
              <Text color="gray">
                {t("notifications.templates.noTemplates")}
              </Text>
            ) : (
              <Flex direction="column" gap="3">
                {templates.map((template) => (
                  <Card key={template.id} className="px-4">
                    <Flex direction="column" gap="3">
                      <Flex justify="between" align="center" wrap="wrap" gap="2">
                        <Flex gap="2" align="center" wrap="wrap">
                          <Text weight="medium">{template.name}</Text>
                          {template.isDefault && (
                            <Text size="1">
                              {t("notifications.templates.defaultTemplate")}
                            </Text>
                          )}
                        </Flex>
                        <Flex gap="2">
                          <Button
                            variant="secondary"
                            onClick={() => handleEditTemplateClick(template)}
                          >
                            {t("common.edit")}
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => handleDeleteTemplateClick(template)}
                            disabled={template.isDefault}
                          >
                            {t("common.delete")}
                          </Button>
                        </Flex>
                      </Flex>
                      <Box>
                        <Text size="2" weight="medium">
                          {t("notifications.templates.subject")}:
                        </Text>
                        <Text size="2">{template.subject}</Text>
                      </Box>
                      <Box>
                        <Text size="2" weight="medium">
                          {t("notifications.templates.content")}:
                        </Text>
                        <Box>{template.content}</Box>
                      </Box>
                    </Flex>
                  </Card>
                ))}
                {savedRenewal && (
                  <Card className="gap-3 px-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{t("renewal.template")}</span>
                      <Button variant="secondary" onClick={() => {
                        setSelectedTemplate(null);
                        setTemplateForm({ type: "renewal", name: "", subject: "", content: savedRenewal.template || defaultReminderText });
                        setIsTemplateDialogOpen(true);
                      }}>{t("common.edit")}</Button>
                    </div>
                    <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                      {savedRenewal.template || defaultReminderText}
                    </p>
                  </Card>
                )}
              </Flex>
            )}
          </Box>
        </Box>
      </Flex>
    );
  };

  const renderGlobalSettingsTab = () => {
    if (!settings) return <p>{t("notifications.fetch.error")}</p>;
    return (
      <form id="global-notifications" className="grid min-w-0 gap-4 py-3"
        onSubmit={event => { event.preventDefault(); handleSave(); }}>
        {(["monitors", "agents"] as const).map(key => {
          const value = settings[key];
          const Icon = key === "agents" ? Server : Globe;
          const title = t("notifications.settings." + key);
          return (
            <fieldset key={key} disabled={saving}
              className="grid min-w-0 gap-4 rounded-2xl border bg-background/35 p-4 sm:p-5">
              <label className="flex items-center justify-between gap-3 text-sm font-semibold">
                <span className="flex items-center gap-2"><Icon size={17} className="text-primary" />{title}</span>
                <Switch checked={value.enabled}
                  onCheckedChange={enabled => setSettings({ ...settings, [key]: { ...value, enabled } })} />
              </label>
              {value.enabled && (
                <NotificationFields value={value} channels={channels}
                  onChange={rules => setSettings({ ...settings, [key]: rules })}>
                  {key === "agents" && renewal && (
                    <div className="grid min-w-0 gap-4 border-t pt-4">
                      <label className="flex items-center justify-between gap-3">
                        {t("renewal.remind")}
                        <Switch checked={renewal.enabled}
                          onCheckedChange={enabled => setRenewalDraft({ ...renewal, enabled })} />
                      </label>
                      {renewal.enabled && <ReminderScheduleFields value={renewal}
                        onChange={schedule => setRenewalDraft({ ...renewal, ...schedule })} />}
                    </div>
                  )}
                </NotificationFields>
              )}
            </fieldset>
          );
        })}
      </form>
    );
  };

  const renderChannelDialog = () => {
    const isOpen = isAddChannelOpen || isEditChannelOpen;
    const title = isEditChannelOpen
      ? t("notifications.channels.edit")
      : t("notifications.channels.add");

    return (
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) {
            setIsAddChannelOpen(false);
            setIsEditChannelOpen(false);
          }
        }}
      >
        <DialogContent className="dialog-form">
          <DialogTitle>{title}</DialogTitle>
          <div className="dialog-fields">
            <DialogDescription>
              {t("notifications.channels.dialogDescription")}
            </DialogDescription>
            <TextField.Input
              placeholder={t("notifications.channels.name")}
              value={channelForm.name}
              onChange={(e) =>
                setChannelForm({ ...channelForm, name: e.target.value })
              }
            />
            {channelFormErrors.name && (
              <Text role="alert" className="text-xs text-destructive">
                {channelFormErrors.name}
              </Text>
            )}
            <Select
              value={channelForm.type}
              onValueChange={(value) =>
                setChannelForm({ ...channelForm, type: value })
              }
            >
              <SelectTrigger aria-label={t("notifications.channels.type")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="telegram">
                  {t("notifications.channels.type.telegram")}
                </SelectItem>
                <SelectItem value="resend">
                  {t("notifications.channels.type.resend")}
                </SelectItem>
                <SelectItem value="feishu">
                  {t("notifications.channels.type.feishu")}
                </SelectItem>
                <SelectItem value="wecom">
                  {t("notifications.channels.type.wecom")}
                </SelectItem>
                <SelectItem value="webhook" disabled>
                  {t("notifications.channels.type.webhook")} (Coming Soon)
                </SelectItem>
                <SelectItem value="slack" disabled>
                  {t("notifications.channels.type.slack")} (Coming Soon)
                </SelectItem>
                <SelectItem value="dingtalk" disabled>
                  {t("notifications.channels.type.dingtalk")} (Coming Soon)
                </SelectItem>
              </SelectContent>
            </Select>
            {channelForm.type === "telegram" && (
              <>
                <TextField.Input
                  placeholder="Bot Token"
                  value={channelForm.config.botToken}
                  onChange={(e) =>
                    setChannelForm({
                      ...channelForm,
                      config: {
                        ...channelForm.config,
                        botToken: e.target.value,
                      },
                    })
                  }
                />
                {channelFormErrors.botToken && (
                  <Text role="alert" className="text-xs text-destructive">
                    {channelFormErrors.botToken}
                  </Text>
                )}
                <TextField.Input
                  placeholder="Chat ID"
                  value={channelForm.config.chatId}
                  onChange={(e) =>
                    setChannelForm({
                      ...channelForm,
                      config: { ...channelForm.config, chatId: e.target.value },
                    })
                  }
                />
                {channelFormErrors.chatId && (
                  <Text role="alert" className="text-xs text-destructive">
                    {channelFormErrors.chatId}
                  </Text>
                )}
              </>
            )}
            {channelForm.type === "resend" && (
              <>
                <TextField.Input
                  placeholder={t("notifications.channels.apiKey")}
                  value={channelForm.config.apiKey}
                  onChange={(e) =>
                    setChannelForm({
                      ...channelForm,
                      config: { ...channelForm.config, apiKey: e.target.value },
                    })
                  }
                />
                {channelFormErrors.apiKey && (
                  <Text role="alert" className="text-xs text-destructive">
                    {channelFormErrors.apiKey}
                  </Text>
                )}
                <TextField.Input
                  placeholder={t("notifications.channels.from")}
                  value={channelForm.config.from}
                  onChange={(e) =>
                    setChannelForm({
                      ...channelForm,
                      config: { ...channelForm.config, from: e.target.value },
                    })
                  }
                />
                {channelFormErrors.from && (
                  <Text role="alert" className="text-xs text-destructive">
                    {channelFormErrors.from}
                  </Text>
                )}
                <TextField.Input
                  placeholder={t("notifications.channels.to")}
                  value={channelForm.config.to}
                  onChange={(e) =>
                    setChannelForm({
                      ...channelForm,
                      config: { ...channelForm.config, to: e.target.value },
                    })
                  }
                />
                {channelFormErrors.to && (
                  <Text role="alert" className="text-xs text-destructive">
                    {channelFormErrors.to}
                  </Text>
                )}
              </>
            )}
            {(channelForm.type === "feishu" ||
              channelForm.type === "wecom") && (
                <>
                  <TextField.Input
                    placeholder={t("notifications.channels.webhookUrl")}
                    value={channelForm.config.webhookUrl}
                    onChange={(e) =>
                      setChannelForm({
                        ...channelForm,
                        config: {
                          ...channelForm.config,
                          webhookUrl: e.target.value,
                        },
                      })
                    }
                  />
                  {channelFormErrors.webhookUrl && (
                    <Text role="alert" className="text-xs text-destructive">
                      {channelFormErrors.webhookUrl}
                    </Text>
                  )}
                </>
              )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">{t("common.cancel")}</Button>
            </DialogClose>
            <Button onClick={handleSaveChannel} disabled={saving}>
              {saving ? t("common.savingChanges") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  };

  // 渲染模板对话框
  const renderTemplateDialog = () => {
    const isRenewal = !selectedTemplate && templateForm.type === "renewal";
    const variables = isRenewal
      ? ["name", "region", "provider", "due", "remaining", "price", "cycle", "auto"]
          .map(key => ({ key, value: "${" + key + "}" }))
      : templateVariables;
    return (
      <Dialog
        open={isTemplateDialogOpen}
        onOpenChange={setIsTemplateDialogOpen}
      >
        <DialogContent className="dialog-form" aria-describedby={undefined}>
          <DialogTitle>
            {isRenewal ? t("renewal.template") : selectedTemplate
              ? t("notifications.templates.edit")
              : t("notifications.templates.add")}
          </DialogTitle>
          <div className="dialog-fields">
            {!isRenewal && <>
              <TextField.Input
                placeholder={t("notifications.templates.name")}
                value={templateForm.name}
                onChange={(e) =>
                  setTemplateForm({ ...templateForm, name: e.target.value })
                }
              />
              <Select
                value={templateForm.type}
                onValueChange={(value) =>
                  setTemplateForm({ ...templateForm, type: value })
                }
              >
                <SelectTrigger aria-label={t("notifications.templates.title")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monitor">
                    {t("notifications.settings.monitors")}
                  </SelectItem>
                  <SelectItem value="agent">
                    {t("notifications.settings.agents")}
                  </SelectItem>
                </SelectContent>
              </Select>
              <TextField.Input
                placeholder={t("notifications.templates.subject")}
                value={templateForm.subject}
                onChange={(e) =>
                  setTemplateForm({ ...templateForm, subject: e.target.value })
                }
              />
            </>}
            <TextArea
              ref={contentTextAreaRef}
              aria-label={t("notifications.templates.content")}
              placeholder={isRenewal ? defaultReminderText : t("notifications.templates.content")}
              maxLength={isRenewal ? 500 : undefined}
              value={templateForm.content}
              onChange={(e) =>
                setTemplateForm({ ...templateForm, content: e.target.value })
              }
              rows={5}
            />
            <Box>
              <Text size="2" weight="medium" mb="2">
                {t("notifications.templates.variables")}
              </Text>
              <div className="mt-2 flex flex-wrap gap-2">
                {variables.map((variable) => (
                  <Button
                    key={variable.value}
                    size="sm"
                    className="h-8 px-2.5 text-xs sm:h-7"
                    variant="secondary"
                    onClick={() => insertVariable(variable.value)}
                  >
                    {isRenewal ? variable.value : t(`notifications.variables.${variable.key}`)}
                  </Button>
                ))}
              </div>
            </Box>
          </div>
          <DialogFooter>
            {isRenewal && <Button variant="secondary" className="mr-auto" disabled={templateForm.content === defaultReminderText}
              onClick={() => setTemplateForm({ ...templateForm, content: defaultReminderText })}>{t("renewal.resetTemplate")}</Button>}
            <DialogClose asChild>
              <Button variant="ghost">{t("common.cancel")}</Button>
            </DialogClose>
            <Button onClick={handleSaveTemplate} disabled={saving}>
              {saving ? t("common.savingChanges") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  };

  // 渲染删除模板对话框
  return (
    <Box>
      <Container>
        <Box mb="4">
          <Flex justify="between" align="center" wrap="wrap" gap="2">
            <Flex align="center" gap="2">
              <Heading size="6">
                {t("notifications.title")}
              </Heading>
            </Flex>
            {tab !== "templates" && tab !== "channels" && (
              <Button className="ml-auto" type="submit" form="global-notifications" disabled={saving || loading}>
                {saving ? t("common.savingChanges") : t("common.save")}
              </Button>
            )}
          </Flex>
        </Box>

        {loading ? (
          <Flex justify="center" align="center" direction="column" gap="3" style={{ minHeight: "400px" }}>
            <LoadingSpinner />
            <Text color="gray">{t("common.loading")}</Text>
          </Flex>
        ) : (
          <Card className="mb-4">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="overflow-auto">
                <TabsTrigger value="global">
                  {t("notifications.tabs.global")}
                </TabsTrigger>
                <TabsTrigger value="channels">
                  {t("notifications.tabs.channels")}
                </TabsTrigger>
                <TabsTrigger value="templates">
                  {t("notifications.tabs.templates")}
                </TabsTrigger>
              </TabsList>
              <Box pt="2" px="2">
                <TabsContent value="global">
                  {renderGlobalSettingsTab()}
                </TabsContent>
                <TabsContent value="channels">
                  {renderChannelsTab()}
                </TabsContent>
                <TabsContent value="templates">
                  {renderTemplatesTab()}
                </TabsContent>
              </Box>
            </Tabs>
          </Card>
        )}
      </Container>

      {renderChannelDialog()}
      <DeleteDialog
        open={isDeleteChannelOpen}
        onOpenChange={setIsDeleteChannelOpen}
        title={t("notifications.channels.deleteConfirmTitle")}
        name={channels.find(channel => channel.id === selectedChannelId)?.name}
        description={t("notifications.channels.deleteConfirmMessage")}
        busy={saving}
        onConfirm={handleConfirmDeleteChannel}
      />
      {renderTemplateDialog()}
      <DeleteDialog
        open={isDeleteTemplateOpen}
        onOpenChange={setIsDeleteTemplateOpen}
        title={t("notifications.templates.deleteConfirmTitle")}
        name={selectedTemplate?.name}
        description={t("notifications.templates.deleteConfirmMessage")}
        busy={saving}
        onConfirm={handleConfirmDeleteTemplate}
      />
    </Box>
  );
};

export default NotificationsConfig;

import React, { useRef, useContext, useState, useEffect, useCallback } from 'react'
import '../../styles/Dashboard.css'
import '../../styles/AdminDashboard.css'
import { FaUserPlus, FaMobile, FaUserShield, FaTrashAlt, FaUser, FaFolderOpen, FaList, FaProjectDiagram, FaImages, FaCog } from 'react-icons/fa';
import { LuCheck, LuEye, LuEyeOff, LuPencil, LuPlus, LuServer, LuShieldCheck, LuTrash2, LuUserCheck, LuUserPlus, LuUsers, LuX, LuChevronUp, LuChevronDown } from 'react-icons/lu';
import AuthContext from '../../context/AuthContext'
import axios from 'axios'
import { useNavigate, useLocation } from 'react-router-dom'

import NewUserDialog from '../../components/dialogs/NewUserDialog'
import UserUpdateDialog from '../../components/dialogs/UserUpdateDialog'
import ActivityLogs from '../../components/admin/ActivityLogs'
import OtpLogs from '../../components/admin/OtpLogs'
import ReportsOverview from '../../components/admin/ReportsOverview'
import useProfileEditor from '../../hooks/useProfileEditor'
import { TiArrowBack } from 'react-icons/ti'
import { FaShieldAlt, FaChartLine, FaGlobeAfrica } from 'react-icons/fa'
import { companyLogoUrl } from '../../utils/companyLogo'
import { isValidEmail } from '../../utils/email'
import AppShell from '../../components/layout/AppShell'
import BrandLogo from '../../components/common/BrandLogo'
import Users from '../../components/admin/Users'
import DocumentLogs from '../../components/admin/DocumentLogs'
import CompanyEdits from '../../components/admin/CompanyEdits'
import * as constants from "../../config/env"
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Button from '@mui/material/Button';
import { FaExclamationTriangle } from 'react-icons/fa';
import { Switch, Tooltip, CircularProgress } from '@mui/material';
import LoadingMini from '../../components/loaders/LoadingMini';
import TimedAlert from '../../components/common/TimedAlert';
import { jsonPhoneCodesData } from '../../data/countryPhoneCodes';
import SmsProviderSettings from '../../components/admin/SmsProviderSettings';
import TimeZoneSettings from '../../components/admin/TimeZoneSettings';
import useOtpAvailability from '../../hooks/useOtpAvailability';
import { otpError } from '../../api/otp';
import { PILL } from '../../components/common/pillButton';
import { ConfirmDialog, PropertyRow, PropertyValue } from '../../components/common/dialogKit';

function CustomTabPanel({ children, value, index, fill = false, className = '', ...other }) {
    return (
        <div
            role="tabpanel"
            hidden={value !== index}
            id={`simple-tabpanel-${index}`}
            aria-labelledby={`simple-tab-${index}`}
            className={`${className}${fill ? ' tabpanel-fill' : ''}`.trim() || undefined}
            {...other}
        >
            {value === index && (
                <Box className="tabpanel-body" sx={{ p: { xs: 1, sm: 1.5 }, backgroundColor: '#fff' }}>
                    <Typography component="div" className="tabpanel-content">{children}</Typography>
                </Box>
            )}
        </div>
    )
}

const PanelHeader = ({ title, subtitle }) => (
    <div className="admin-panel-header">
        <h2 className="admin-panel-title">{title}</h2>
        {subtitle && <p className="admin-panel-subtitle" title={subtitle}>{subtitle}</p>}
    </div>
)

function a11yProps(index) {
    return {
        id: `simple-tab-${index}`,
        'aria-controls': `simple-tabpanel-${index}`,
    }
}

// --- Extracted Components ---
const signerCount = (n) => `${n} ${n === 1 ? 'signer' : 'signers'}`

const AddSignerForm = ({
    onSubmit, checked, setChecked, emailInputRef, phoneNumberRef, phoneCodeRef,
    otpAvailable = true, otpLoading = false, otpMessage = ''
}) => (
    <form onSubmit={onSubmit} className="wf-add">
        <h4 className="wf-add-title"><LuUserPlus aria-hidden="true" />Add new signer</h4>
        <div className="wf-add-row">
            <input
                ref={emailInputRef}
                className="admin-input wf-add-email"
                type="email"
                name="to"
                placeholder="Enter email e.g. example@gmail.com"
                required
                aria-label="Signer email"
            />
            {checked && otpAvailable && (
                <>
                    <select
                        ref={phoneCodeRef}
                        className="admin-input wf-add-code"
                        name="phoneCode"
                        aria-label="Select country code"
                    >
                        <option value="+254">Kenya (+254)</option>
                        {jsonPhoneCodesData.map((item, index) => (
                            <option key={index} value={item.dial_code}>
                                {item.name} ({item.dial_code})
                            </option>
                        ))}
                    </select>
                    <input
                        ref={phoneNumberRef}
                        type="tel"
                        className="admin-input wf-add-phone"
                        maxLength={15}
                        name="phoneNumber"
                        placeholder="e.g. 722XXXXXX"
                        pattern="[1-9][0-9]{6,14}"
                        title="Enter a valid phone number without the country code"
                        aria-label="Phone number"
                    />
                </>
            )}
            <Button type="submit" variant="contained" color="primary" sx={PILL} startIcon={<LuPlus />}>
                Add Signer
            </Button>
        </div>
        <div className="wf-add-option">
            <Tooltip title={!otpLoading && !otpAvailable ? otpMessage : ''} placement="top">
                <span>
                    <Switch
                        id="otpSwitch"
                        checked={checked && otpAvailable}
                        disabled={otpLoading || !otpAvailable}
                        onChange={e => setChecked(e.target.checked)}
                        inputProps={{ 'aria-label': 'Enable SMS OTP verification' }}
                        size="small"
                    />
                </span>
            </Tooltip>
            <label htmlFor="otpSwitch">Enable SMS OTP verification</label>
        </div>
        {!otpLoading && !otpAvailable && otpMessage && (
            <div className="alert alert-warning py-1 px-2 mb-0" role="status" style={{ fontSize: 12 }}>
                {otpMessage}
            </div>
        )}
    </form>
)

// "+254722000111" -> { code: '+254', number: '722000111' } (longest matching dial code).
const splitPhone = (phone = '') => {
    const codes = ['+254', ...jsonPhoneCodesData.map((c) => c.dial_code)].filter(Boolean)
    const code = codes.filter((c) => phone.startsWith(c)).sort((a, b) => b.length - a.length)[0] || '+254'
    return { code, number: phone.startsWith(code) ? phone.slice(code.length) : phone.replace(/^\+/, '') }
}

// Inline editor for one signer: SMS OTP on/off and the phone number.
const SignerEditor = ({ signer, otpAvailable, otpMessage, onSave, onCancel }) => {
    const initial = splitPhone(signer.phone || '')
    const [otp, setOtp] = useState(!!signer.phone)
    const [code, setCode] = useState(initial.code)
    const [number, setNumber] = useState(signer.phone ? initial.number : '')
    const [error, setError] = useState('')
    const save = () => {
        if (otp && !otpAvailable) return setError(otpMessage || 'SMS codes are not available for your organisation.')
        if (otp && !/^[1-9][0-9]{6,14}$/.test(number.trim())) return setError('Enter a valid phone number without the country code, e.g. 722XXXXXX')
        onSave(otp ? `${code}${number.trim()}` : '')
    }
    return (
        <div className="wf-signer-editor">
            <div className="wf-add-option">
                <Tooltip title={!otpAvailable && !signer.phone ? otpMessage : ''} placement="top">
                    <span>
                        <Switch size="small" checked={otp} disabled={!otpAvailable && !otp}
                            onChange={(e) => { setOtp(e.target.checked); setError('') }}
                            inputProps={{ 'aria-label': `SMS OTP for ${signer.email}` }} />
                    </span>
                </Tooltip>
                <span>SMS OTP verification</span>
            </div>
            {otp && (
                <div className="wf-add-row">
                    <select className="admin-input wf-add-code" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Select country code">
                        <option value="+254">Kenya (+254)</option>
                        {jsonPhoneCodesData.map((item, index) => (
                            <option key={index} value={item.dial_code}>{item.name} ({item.dial_code})</option>
                        ))}
                    </select>
                    <input className="admin-input wf-add-phone" type="tel" maxLength={15} placeholder="e.g. 722XXXXXX"
                        value={number} onChange={(e) => { setNumber(e.target.value); setError('') }} aria-label="Phone number"
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save() } }} />
                </div>
            )}
            {error && <div className="wf-editor-error" role="alert">{error}</div>}
            <div className="wf-editor-actions">
                <Button type="button" variant="outlined" sx={PILL} onClick={onCancel}>Cancel</Button>
                <Button type="button" variant="contained" sx={PILL} onClick={save}>Save</Button>
            </div>
        </div>
    )
}

// Signers of a workflow in signing order: move up/down, edit SMS OTP and phone, remove.
const SignersList = ({ signers, removeSigner, moveSigner, updateSigner, otpAvailable = true, otpMessage = '' }) => {
    const [editing, setEditing] = useState(null) // email of the signer being edited
    return (
        <div className="wf-signers">
            <div className="wf-section-label">
                <span>Signers, in signing order</span>
                <span>{signerCount(signers.length)}</span>
            </div>
            <ol className="wf-signer-list">
                {signers.map((item, index) => (
                    <li key={item.email} className={`wf-signer${editing === item.email ? ' is-editing' : ''}`}>
                        <span className="wf-signer-num">{index + 1}</span>
                        <span className="wf-signer-main">
                            <span className="wf-signer-email">{item.email}</span>
                            {item.phone && <span className="wf-signer-phone">{item.phone}</span>}
                        </span>
                        <span className="wf-signer-tags">
                            {item.phone && (
                                <Tooltip title="OTP authentication enabled" placement="top">
                                    <span className="wf-tag wf-tag-otp"><LuShieldCheck aria-hidden="true" />OTP</span>
                                </Tooltip>
                            )}
                            {item.authenticate && (
                                <Tooltip title="Account verification enabled" placement="top">
                                    <span className="wf-tag wf-tag-verify"><LuUserCheck aria-hidden="true" />Verified</span>
                                </Tooltip>
                            )}
                            {moveSigner && (
                                <>
                                    <button type="button" className="admin-icon-btn" title="Move up" aria-label={`Move ${item.email} up`}
                                        disabled={index === 0} onClick={() => moveSigner(index, -1)}><LuChevronUp /></button>
                                    <button type="button" className="admin-icon-btn" title="Move down" aria-label={`Move ${item.email} down`}
                                        disabled={index === signers.length - 1} onClick={() => moveSigner(index, 1)}><LuChevronDown /></button>
                                </>
                            )}
                            {updateSigner && (
                                <button type="button" className="admin-icon-btn" title="Edit signer" aria-label={`Edit ${item.email}`}
                                    onClick={() => setEditing(editing === item.email ? null : item.email)}><LuPencil /></button>
                            )}
                            <button
                                type="button"
                                className="admin-icon-btn"
                                title="Remove signer"
                                aria-label={`Remove ${item.email}`}
                                onClick={e => removeSigner(e, item.email)}
                            >
                                <LuX />
                            </button>
                        </span>
                        {editing === item.email && (
                            <SignerEditor
                                signer={item}
                                otpAvailable={otpAvailable}
                                otpMessage={otpMessage}
                                onCancel={() => setEditing(null)}
                                onSave={(phone) => { updateSigner(item.email, phone); setEditing(null) }}
                            />
                        )}
                    </li>
                ))}
            </ol>
        </div>
    )
}

function AdminDashboard() {
    // --- State ---
    const [value, setValue] = useState(0)
    const [value2, setValue2] = useState(0)
    const [showPassword, setShowPassword] = useState(false)
    const [opendialognewuser, setOpenDialogNewUser] = useState(false)
    const [opendialogupdateuser, setOpenDialogUpdateUser] = useState(false)
    const [users, setUsers] = useState([])
    const [currentedituseremail, setCurrentEditUserEmail] = useState('')
    const [loading, setLoading] = useState(false)
    const [selectedUserId, setSelectedUserId] = useState(null)
    const [opendialogcompanyedits, setOpenDialogCompanyEdits] = useState(false)
    const location = useLocation()
    const { authTokens, logoutUser, user } = useContext(AuthContext)
    const otpAvailability = useOtpAvailability()
    const [avatar, setAvatar] = useState('')
    const [openalert, setOpenAlert] = useState(false)
    const [alertseverity, setAlertSeverity] = useState('')
    const [alertmsg, setAlertMsg] = useState('')
    // Same "Edit my profile" / "Reset password" as the home page's account menu.
    const profile = useProfileEditor({
        user, authTokens, avatar, setAvatar,
        notify: (msg, severity) => {
            setAlertMsg(msg); setAlertSeverity(severity); setOpenAlert(true)
            setTimeout(() => setOpenAlert(false), 3000)
        },
    })
    const [companylogs, setCompanyLogs] = useState([])
    const [companydocs, setCompanyDocs] = useState([])
    const [companylogo, setCompanyLogo] = useState('')
    const [smtpconfigs, setSMTPConfigs] = useState({})
    const [sidebarOpen, setSidebarOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 992)
    const [filters, setFilters] = useState({ start_date: '', end_date: '' })
    const [loadingDocs, setLoadingDocs] = useState(false)
    const [loadingUsers, setLoadingUsers] = useState(false)
    const [loadingActivity, setLoadingActivity] = useState(false)
    const [openConfirmDialog, setOpenConfirmDialog] = useState(false)
    const [pendingFormData, setPendingFormData] = useState(null)
    const [organizationWorkflows, setOrganizationWorkflows] = useState([])
    const [workflow, setWorkflow] = useState('')
    const [signers, setSigners] = useState([])
    const [selectedworkflowtitle, setSelectedWorkflowTitle] = useState('')
    const [checked, setChecked] = useState(false)
    const [updateWorkflow, setUpdateWorkflow] = useState(false)
    const [wfTitleUpdated, setWfTitleUpdated] = useState(false)
    const [openDeleteDialog, setOpenDeleteDialog] = useState(false)
    const [workflowLoading, setWorkflowLoading] = useState(false)
    const [editingTitle, setEditingTitle] = useState(false)
    const [editingTitleValue, setEditingTitleValue] = useState('')

    const emailInputRef = useRef()
    const phoneNumberRef = useRef()
    const wfTitleRef = useRef()
    const phoneCodeRef = useRef()
    const [formData, setFormData] = useState({
        smtpPort: '',
        smtpHost: '',
        smtpUsername: '',
        smtpPassword: '',
        smtpDisplayName: ''
    })

    // --- Handlers ---
    const handleChange = (_, newValue) => setValue(newValue)
    const handleChange2 = (_, newValue) => setValue2(newValue)
    const handleTogglePassword = () => setShowPassword(prev => !prev)

    // --- Signer logic ---
    const validateEmail = isValidEmail

    const removeSigner = useCallback((e, email) => {
        setSigners(prev => {
            const updated = prev.filter(item => item.email !== email)
            if (updated.length === 0) {
                setUpdateWorkflow(false)
                setWorkflow('')
                setSelectedWorkflowTitle('')
            } else if (value2 === 0) {
                setUpdateWorkflow(true)
            }
            return updated
        })
    }, [value2])

    // Change the signing order: swap a signer with the one above (-1) or below (+1).
    const moveSigner = useCallback((index, direction) => {
        setSigners(prev => {
            const target = index + direction
            if (target < 0 || target >= prev.length) return prev
            const next = [...prev];
            [next[index], next[target]] = [next[target], next[index]]
            return next
        })
        if (value2 === 0) setUpdateWorkflow(true)
    }, [value2])

    // Turn SMS OTP on (with a phone number) or off (empty phone) for one signer.
    const updateSigner = useCallback((email, phone) => {
        setSigners(prev => prev.map(s => {
            if (s.email !== email) return s
            const { phone: _old, ...rest } = s // eslint-disable-line no-unused-vars
            return phone ? { ...rest, phone } : rest
        }))
        if (value2 === 0) setUpdateWorkflow(true)
    }, [value2])

    const addMailList = useCallback((e) => {
        e.preventDefault()
        const email = emailInputRef.current.value
        if (checked && !otpAvailability.available) {
            setOpenAlert(true)
            setAlertMsg(otpAvailability.message)
            setAlertSeverity('error')
            setTimeout(() => setOpenAlert(false), 6000)
            return
        }
        if (checked && (!phoneNumberRef.current.value || !phoneCodeRef.current.value)) {
            setOpenAlert(true)
            setAlertMsg('phone number is required for otp')
            setAlertSeverity('error')
            setTimeout(() => setOpenAlert(false), 3000)
            return
        }
        if (!email) {
            setOpenAlert(true)
            setAlertMsg('Email is required')
            setAlertSeverity('error')
            setTimeout(() => setOpenAlert(false), 3000)
            return
        }
        if (!validateEmail(email)) {
            setOpenAlert(true)
            setAlertMsg(`email ${email} is invalid, enter a valid email address`)
            setAlertSeverity('error')
            setTimeout(() => setOpenAlert(false), 3000)
            return
        }
        const otp = checked
        const signer = {
            email,
            ...(otp && { phone: `${phoneCodeRef.current.value}${phoneNumberRef.current.value}` }),
        }
        setSigners(prev => {
            if (prev.some(item => item.email === email)) {
                setOpenAlert(true)
                setAlertMsg('email already exists, enter another signer or send to signers')
                setAlertSeverity('error')
                setTimeout(() => setOpenAlert(false), 3000)
                return prev
            }
            emailInputRef.current.value = ''
            if (checked) phoneNumberRef.current.value = ''
            setChecked(false)
            if (value2 === 0) setUpdateWorkflow(true)
            return [...prev, signer]
        })
    }, [checked, value2, otpAvailability.available, otpAvailability.message])

    // --- API Calls ---
    const navigate = useNavigate()

    const getSmtpConfigs = useCallback(async () => {
        setLoading(true)
        try {
            const res = await axios.get(`${constants.devApiBaseUrl}/api/get/smtp/configs/`, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${authTokens.access}`
                }
            })
            setSMTPConfigs(res.data)
        } catch (error) { }
        setLoading(false)
    }, [authTokens])

    const saveSettings = async (e) => {
        e.preventDefault()
        setPendingFormData(formData)
        setOpenConfirmDialog(true)
    }

    const handleConfirmedSubmit = async () => {
        setLoading(true)
        setOpenConfirmDialog(false)
        let data = JSON.stringify({
            ...(pendingFormData.smtpPort && { "port": `${pendingFormData.smtpPort}` }),
            ...(pendingFormData.smtpHost && { "url": `${pendingFormData.smtpHost}` }),
            ...(pendingFormData.smtpUsername && { "username": `${pendingFormData.smtpUsername}` }),
            ...(pendingFormData.smtpDisplayName && { "display_name": `${pendingFormData.smtpDisplayName}` }),
            ...(pendingFormData.smtpPassword && { "password": `${pendingFormData.smtpPassword}` }),
        })
        try {
            await axios.post(`${constants.devApiBaseUrl}/api/update/smtp/configs/ `, data, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${authTokens.access}`
                }
            })
            getSmtpConfigs()
            setOpenAlert(true)
            setAlertSeverity('success')
            setAlertMsg('SMTP settings updated successfully!')
            setFormData({
                smtpPort: '',
                smtpHost: '',
                smtpUsername: '',
                smtpPassword: '',
                smtpDisplayName: ''
            })
        } catch (error) {
            setOpenAlert(true)
            setAlertSeverity('error')
            setAlertMsg('Failed to update SMTP settings. Please try again.')
        }
        setLoading(false)
    }

    const handleCancelSubmit = () => {
        setOpenConfirmDialog(false)
        setPendingFormData(null)
    }

    const getCompanyLogo = useCallback(() => {
        axios.get(`${constants.devApiBaseUrl}/api/logo/`, {
            headers: { 'Authorization': `Bearer ${authTokens.access} ` }
        }).then(res => {
            setCompanyLogo(companyLogoUrl(res.data))
        })
    }, [authTokens])

    const getAvatar = useCallback(() => {
        axios.get(`${constants.devApiBaseUrl}/api/avatar/`, {
            headers: { 'Authorization': `Bearer ${authTokens.access}` }
        }).then(res => {
            setAvatar(`${constants.devApiBaseUrl}${res.data['avatar_url']}`)
        })
    }, [authTokens])

    const getDocLogs = useCallback(() => {
        setLoadingDocs(true)
        setValue(1)
        const params = {}
        if (filters.start_date) params.start_date = filters.start_date
        if (filters.end_date) params.end_date = filters.end_date
        axios.get(`${constants.devApiBaseUrl}/api/doc/logs/`, {
            headers: { 'Authorization': `Bearer ${authTokens.access}` },
            params
        }).then(res => {
            setCompanyDocs(res.data)
        }).finally(() => setLoadingDocs(false))
    }, [authTokens, filters])

    const getlogs = useCallback(() => {
        setLoadingActivity(true)
        setValue(2)
        // The server scopes the log to this admin's organisation from the login token.
        let data = {}
        if (filters.startDate) data.start_date = filters.startDate
        if (filters.endDate) data.end_date = filters.endDate
        axios.post(`${constants.devApiBaseUrl}/api/logs/`, data, {
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authTokens.access}` }
        }).then(res => {
            setCompanyLogs(res.data)
        }).catch(() => setCompanyLogs([]))
            .finally(() => setLoadingActivity(false))
    }, [authTokens, filters])

    const getusers = useCallback(() => {
        setLoadingUsers(true)
        setValue(0)
        axios.post(`${constants.devApiBaseUrl}/api/users/`, { company: user.companyid }, {
            headers: {
                'Authorization': `Bearer ${authTokens.access} `,
                'Content-Type': 'application/json'
            }
        }).then(res => {
            setUsers(res.data)
        }).finally(() => setLoadingUsers(false))
    }, [authTokens, user])

    const getWorkflows = useCallback(async () => {
        try {
            const res = await axios.get(`${constants.devApiBaseUrl}/api/organization/workflows/`, {
                headers: { 'Authorization': `Bearer ${authTokens.access}` }
            })
            setOrganizationWorkflows(res.data)
            console.log(res.data)
        } catch (error) { }
    }, [authTokens])

    const AddOrganizationWorkflow = (e, selectedValue) => {
        setWorkflow(e.target.value)
        const intValue = +selectedValue
        const selectedWorkflow = organizationWorkflows.find((wf) => wf.id === intValue)
        if (selectedWorkflow) {
            setSelectedWorkflowTitle(selectedWorkflow.title)
            setSigners(selectedWorkflow.signers || [])
        }
    }

    const createOrganizationWorkflow = async (e) => {
        e.preventDefault()
        setWorkflowLoading(true)
        const workflowData = {
            title: wfTitleRef.current.value,
            users: signers
        }
        try {
            await axios.post(
                `${constants.devApiBaseUrl}/api/organization/workflows/create/`,
                workflowData,
                {
                    headers: {
                        'Authorization': `Bearer ${authTokens.access}`,
                        'Content-Type': 'application/json',
                    },
                }
            )
            setOpenAlert(true)
            setAlertMsg("new workflow was created successfully")
            setAlertSeverity("success")
            setSigners([])
            getWorkflows()
        } catch (error) {
            // Show why: an SMS (OTP) block or the server's own message, else a general one.
            const e = otpError(error, "Error creating workflow, please try again later")
            const d = error?.response?.data || {}
            const text = e.code ? e.message : [d.detail, d.error, d.message].find((v) => typeof v === 'string' && v.trim())
            setOpenAlert(true)
            setAlertMsg(text || (error?.response ? `Error creating workflow (server error ${error.response.status}), please try again later` : "Could not reach the server, check your connection"))
            setAlertSeverity("error")
        }
        setWorkflowLoading(false)
    }

    const updateOrganizationWorkflow = async () => {
        setWorkflowLoading(true)
        const workflowData = {
            title: editingTitleValue || selectedworkflowtitle,
            users: signers
        }
        try {
            await axios.put(
                `${constants.devApiBaseUrl}/api/organization/workflows/${workflow}/update/`,
                workflowData,
                {
                    headers: {
                        'Authorization': `Bearer ${authTokens.access}`,
                        'Content-Type': 'application/json',
                    },
                }
            )
            setOpenAlert(true)
            setAlertMsg("workflow update successfully")
            setAlertSeverity("success")
            setUpdateWorkflow(false)
            setSelectedWorkflowTitle(workflowData.title)
            await getWorkflows()
        } catch (error) {
            const e = otpError(error, "Update failed, please try again later")
            setOpenAlert(true)
            setAlertMsg(e.code ? e.message : "Update failed, please try again later")
            setAlertSeverity("error")
        }
        setWorkflowLoading(false)
    }

    const handleOpenDeleteDialog = () => setOpenDeleteDialog(true)
    const handleCloseDeleteDialog = () => setOpenDeleteDialog(false)

    const deleteOrganizationWorkflow = async () => {
        setOpenDeleteDialog(false)
        try {
            await axios.delete(
                `${constants.devApiBaseUrl}/api/organization/workflow/${workflow}/delete/`,
                {
                    headers: {
                        'Authorization': `Bearer ${authTokens.access}`,
                        'Content-Type': 'application/json',
                    },
                }
            )
            setOpenAlert(true)
            setAlertMsg("Workflow was deleted successfully")
            setAlertSeverity("success")
            setUpdateWorkflow(false)
            setWorkflow('')
            setSelectedWorkflowTitle('')
            setSigners([])
            getWorkflows()
        } catch (error) {
            setOpenAlert(true)
            setAlertMsg("Error deleting workflow, please try again later")
            setAlertSeverity("error")
        }
    }

    // --- Effects ---
    useEffect(() => {
        getWorkflows()
        getSmtpConfigs()
        getDocLogs()
        getlogs()
        getusers()
        getAvatar()
        getCompanyLogo()
        if (user.is_admin !== "True") navigate('/')
        try {
            setOpenAlert(location.state.openalert)
            setAlertMsg(location.state.alertmsg)
            setAlertSeverity(location.state.alertseverity)
            setTimeout(() => setOpenAlert(false), 3000)
        } catch (err) { }
        // eslint-disable-next-line
    }, [])

    // One list drives both the tab bar and the sidebar, grouped by purpose so
    // neither gets cluttered. `index` is the tab's panel (fixed); the order here
    // is only the display order. `load` fetches the tab's data (and selects it).
    const adminTabGroups = [
        {
            key: 'manage', label: 'Manage', tabs: [
                { index: 0, label: 'Users', Icon: FaUser, load: getusers },
                { index: 1, label: 'Documents', Icon: FaFolderOpen, load: getDocLogs },
                { index: 4, label: 'Workflows', Icon: FaProjectDiagram },
            ],
        },
        {
            key: 'insights', label: 'Reports & logs', tabs: [
                { index: 7, label: 'Reports', Icon: FaChartLine },
                { index: 2, label: 'Account Logs', Icon: FaList, load: getlogs },
                { index: 6, label: 'OTP Activity', Icon: FaShieldAlt },
            ],
        },
        {
            key: 'settings', label: 'Settings', tabs: [
                { index: 8, label: 'Time zone', Icon: FaGlobeAfrica },
                { index: 3, label: 'Email (SMTP)', Icon: FaCog },
                { index: 5, label: 'SMS / OTP Provider', Icon: FaMobile },
            ],
        },
    ].map((g) => ({
        ...g,
        tabs: g.tabs.map((t) => ({ ...t, icon: <t.Icon />, tabIcon: <t.Icon style={{ fontSize: 15 }} /> })),
    }))
    const adminTabs = adminTabGroups.flatMap((g) => g.tabs)

    const openAdminTab = (index) => {
        const tab = adminTabs.find((t) => t.index === index)
        if (!tab) return
        if (tab.load) tab.load()
        else setValue(index)
    }

    // --- Render ---
    return (
        <>
            <CompanyEdits getCompanyLogo={getCompanyLogo} setCompanyLogo={setCompanyLogo} companylogo={companylogo} opendialogcompanyedits={opendialogcompanyedits} setOpenDialogCompanyEdits={setOpenDialogCompanyEdits} />
            {profile.profileDialog}
            <NewUserDialog
                user={user}
                getusers={getusers}
                setOpenDialogNewUser={setOpenDialogNewUser}
                opendialognewuser={opendialognewuser}
                openalert={openalert}
                setOpenAlert={setOpenAlert}
                alertmsg={alertmsg}
                setAlertMsg={setAlertMsg}
                alertseverity={alertseverity}
                setAlertSeverity={setAlertSeverity}
                authTokens={authTokens}
            />
            <UserUpdateDialog
                user={user}
                getusers={getusers}
                useremail={currentedituseremail}
                setOpenDialogUpdateUser={setOpenDialogUpdateUser}
                opendialogupdateuser={opendialogupdateuser}
                openalert={openalert}
                setOpenAlert={setOpenAlert}
                alertmsg={alertmsg}
                setAlertMsg={setAlertMsg}
                alertseverity={alertseverity}
                setAlertSeverity={setAlertSeverity}
                selectedUserId={selectedUserId}
                users={users}
            />

            {/* Delete Workflow Confirmation Dialog */}
            <ConfirmDialog
                open={openDeleteDialog}
                icon={<FaTrashAlt />}
                title="Delete workflow"
                tone="danger"
                message="Delete this workflow? This can't be undone."
                confirmLabel="Delete workflow"
                onConfirm={deleteOrganizationWorkflow}
                onCancel={handleCloseDeleteDialog}
            />

            {/* SMTP Confirmation Dialog */}
            <ConfirmDialog
                open={openConfirmDialog}
                icon={<FaExclamationTriangle />}
                title="Update mail (SMTP) settings"
                maxWidth="sm"
                message={
                    <>
                        This changes how the system sends email. Confirm the new settings:
                    </>
                }
                confirmLabel="Update settings"
                onConfirm={handleConfirmedSubmit}
                onCancel={handleCancelSubmit}
            >
                {pendingFormData && (
                    <>
                        {pendingFormData.smtpHost && <PropertyRow label="SMTP host"><PropertyValue mono>{pendingFormData.smtpHost}</PropertyValue></PropertyRow>}
                        {pendingFormData.smtpPort && <PropertyRow label="SMTP port"><PropertyValue mono>{pendingFormData.smtpPort}</PropertyValue></PropertyRow>}
                        {pendingFormData.smtpUsername && <PropertyRow label="Username"><PropertyValue>{pendingFormData.smtpUsername}</PropertyValue></PropertyRow>}
                        {pendingFormData.smtpDisplayName && <PropertyRow label="Display name"><PropertyValue>{pendingFormData.smtpDisplayName}</PropertyValue></PropertyRow>}
                        {pendingFormData.smtpPassword && <PropertyRow label="Password"><PropertyValue>••••••••</PropertyValue></PropertyRow>}
                    </>
                )}
            </ConfirmDialog>
            <div className="admin-dashboard">
                <AppShell
                    caption="Admin Dashboard"
                    orgName={user.company}
                    // Top: Home; then the dashboard's tabs (same list as the tab bar); then
                    // actions on this page. Bottom (just above "Signed in as"): the other dashboard.
                    sections={[
                        { key: 'home', label: 'Back home', icon: <TiArrowBack size={18} /> },
                        ...adminTabGroups.flatMap((g) => [
                            { key: `h-${g.key}`, type: 'heading', label: g.label },
                            ...g.tabs.map((t) => ({ key: `tab-${t.index}`, label: t.label, icon: t.icon })),
                            // Page actions sit with the group they belong to.
                            ...(g.key === 'manage' ? [{ key: 'new-user', label: 'Add new user', icon: <FaUserPlus /> }] : []),
                        ]),
                    ]}
                    // Account (profile) menu, top right: the same profile options as the home
                    // page, plus the organisation logo for admins only (the server also
                    // refuses logo changes from anyone else).
                    onOpenProfile={profile.openProfile}
                    accountMenuItems={[
                        profile.resetPasswordItem,
                        ...(user.is_admin === "True" ? [
                            { key: 'logo', label: 'Organization logo', icon: <FaImages size={14} />, onClick: () => setOpenDialogCompanyEdits(true) },
                            { key: 'timezone', label: 'Time zone', icon: <FaGlobeAfrica size={14} />, onClick: () => openAdminTab(8) },
                        ] : []),
                        // Super admins only: the platform-wide dashboard.
                        ...(user.is_superuser === 'True' ? [
                            { key: 'sadmin', label: 'Super Admin Dashboard', icon: <FaUserShield size={14} />, onClick: () => navigate('/super/admin/dashboard') },
                        ] : []),
                    ]}
                    activeKey={`tab-${value}`}
                    onSelect={(key) => {
                        if (key.startsWith('tab-')) openAdminTab(Number(key.slice(4)))
                        else if (key === 'home') navigate('/')
                        else if (key === 'new-user') setOpenDialogNewUser(true)
                        else if (key === 'logo') setOpenDialogCompanyEdits(true)
                        else if (key === 'timezone') openAdminTab(8)
                    }}
                    open={sidebarOpen}
                    onOpenChange={setSidebarOpen}
                    userName={[user.first_name, user.last_name].filter(Boolean).join(' ') || user.username}
                    avatarSrc={avatar}
                    onLogout={logoutUser}
                    headerExtra={<BrandLogo src={companylogo} alt="Organization logo" className="admin-topbar-logo" />}
                    mainSx={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
                >
                    <div className='admin-main'>
                        <TimedAlert
                            open={openalert}
                            onClose={() => setOpenAlert(false)}
                            severity={alertseverity}
                            message={alertmsg}
                            setSeverity={setAlertSeverity}
                            setMessage={setAlertMsg}
                        />
                        <Box className='admin-tabs-shell'>
                            <Box className='admin-tabs-bar'>
                                <Tabs value={value} onChange={handleChange} aria-label="admin dashboard tabs" variant="standard" className="admin-tabs-wrap">
                                    {/* Same groups and order as the sidebar; a thin divider starts each group. */}
                                    {adminTabGroups.flatMap((g, gi) => g.tabs.map((t, ti) => (
                                        <Tab key={t.index} value={t.index} iconPosition='start' icon={t.tabIcon} onClick={t.load}
                                            label={t.label} className={gi > 0 && ti === 0 ? 'tab-group-start' : undefined}
                                            {...a11yProps(t.index)} />
                                    )))}
                                </Tabs>
                            </Box>
                            <CustomTabPanel value={value} index={0} className='admin-tabpanel' fill>
                                <PanelHeader title="Organization users" subtitle="People in your organisation who can sign in." />
                                <div id='companyUsers' className='admin-grid'>
                                    <Users
                                        newUser={() => setOpenDialogNewUser(true)}
                                        setOpenDialogUpdateUser={setOpenDialogUpdateUser}
                                        companyid={user.companyid}
                                        users={users}
                                        setSelectedUserId={setSelectedUserId}
                                        licensing
                                        canManageRoles
                                        canDelete
                                        onUsersChanged={getusers}
                                        loading={loadingUsers}
                                        style={{ flex: 1, minHeight: 0, height: '100%' }}
                                    />
                                </div>
                            </CustomTabPanel>
                            <CustomTabPanel value={value} index={1} className='admin-tabpanel' fill>
                                <PanelHeader title="Organization documents" subtitle="Documents sent from your organisation and their signing status." />
                                <div id='companyDocuments' className='admin-grid'>
                                    <DocumentLogs
                                        companydocs={companydocs}
                                        filters={filters}
                                        setFilters={setFilters}
                                        loading={loadingDocs}
                                        getDocLogs={getDocLogs}
                                        style={{ flex: 1, minHeight: 0, height: '100%' }}
                                    />
                                </div>
                            </CustomTabPanel>
                            <CustomTabPanel value={value} index={2} className='admin-tabpanel' fill>
                                <PanelHeader title="Account logs" subtitle="Sign-in and activity history for your users." />
                                <div id='userLogs' className='admin-grid'>
                                    <ActivityLogs
                                        logs={companylogs}
                                        filters={filters}
                                        setFilters={setFilters}
                                        loading={loadingActivity}
                                        getLogs={getlogs}
                                        style={{ flex: 1, minHeight: 0, height: '100%' }}
                                    />
                                </div>
                            </CustomTabPanel>
                            <CustomTabPanel value={value} index={3} className='admin-tabpanel'>
                                <PanelHeader title="Mailer SMTP settings" subtitle="The mail server used to send signing emails from your organisation." />
                                <form onSubmit={saveSettings} autoComplete="off" className='smtp-layout' id='SMT Settings'>
                                    <section className="admin-card smtp-current">
                                        {loading ? <LoadingMini /> :
                                            <>
                                                <div className='admin-card-head'>
                                                    <span className='admin-card-icon'><LuServer aria-hidden="true" /></span>
                                                    <h3 className='admin-card-title'>Current configuration</h3>
                                                </div>
                                                <dl className='smtp-kv'>
                                                    <div><dt>SMTP host</dt><dd className='mono'>{smtpconfigs.url || '—'}</dd></div>
                                                    <div><dt>SMTP port</dt><dd className='mono'>{smtpconfigs.port || '—'}</dd></div>
                                                    <div><dt>SMTP username</dt><dd>{smtpconfigs.username || '—'}</dd></div>
                                                    <div><dt>Mail from</dt><dd>{smtpconfigs.display_name || '—'}</dd></div>
                                                    <div>
                                                        <dt>SMTP password</dt>
                                                        <dd className='smtp-password'>
                                                            <span>{!smtpconfigs.password ? '—' : showPassword ? smtpconfigs.password : '••••••••'}</span>
                                                            {smtpconfigs.password && (
                                                                <button type='button' className='admin-icon-btn' onClick={handleTogglePassword}
                                                                    aria-label={showPassword ? 'Hide password' : 'Show password'} title={showPassword ? 'Hide password' : 'Show password'}>
                                                                    {showPassword ? <LuEyeOff /> : <LuEye />}
                                                                </button>
                                                            )}
                                                        </dd>
                                                    </div>
                                                </dl>
                                            </>
                                        }
                                    </section>
                                    <section className='admin-card smtp-update'>
                                        <div className='admin-card-head'>
                                            <div>
                                                <h3 className='admin-card-title'>Update configuration</h3>
                                                <p className='admin-card-hint'>Fill in only the values you want to change. Empty fields keep their current value.</p>
                                            </div>
                                        </div>
                                        <div className='smtp-grid'>
                                            <label className='admin-field' htmlFor='smtpHost'>SMTP Host
                                                <input className='admin-input' id='smtpHost' name='smtpHost' type='text' autoComplete='off'
                                                    placeholder='Enter new SMTP host' value={formData.smtpHost}
                                                    onChange={e => setFormData({ ...formData, smtpHost: e.target.value })} />
                                            </label>
                                            <label className='admin-field' htmlFor='smtpPort'>SMTP Port
                                                <input className='admin-input' id='smtpPort' name='smtpPort' type='number' autoComplete='off'
                                                    placeholder='Enter new SMTP port' value={formData.smtpPort}
                                                    onChange={e => setFormData({ ...formData, smtpPort: e.target.value })} />
                                            </label>
                                            <label className='admin-field' htmlFor='smtpUsername'>SMTP Username
                                                <input className='admin-input' id='smtpUsername' name='smtpUsername' type='email' autoComplete='off'
                                                    placeholder='Enter new SMTP username' value={formData.smtpUsername}
                                                    onChange={e => setFormData({ ...formData, smtpUsername: e.target.value })} />
                                            </label>
                                            <label className='admin-field' htmlFor='smtpDisplayName'>SMTP Mail From
                                                <input className='admin-input' id='smtpDisplayName' name='smtpDisplayName' type='text' autoComplete='off'
                                                    placeholder='Enter new SMTP display name' value={formData.smtpDisplayName}
                                                    onChange={e => setFormData({ ...formData, smtpDisplayName: e.target.value })} />
                                            </label>
                                            <label className='admin-field smtp-wide' htmlFor='smtpPassword'>SMTP Password
                                                <input className='admin-input' id='smtpPassword' name='smtpPassword' type={showPassword ? 'text' : 'password'} autoComplete='new-password'
                                                    placeholder='Enter new SMTP password' value={formData.smtpPassword}
                                                    onChange={e => setFormData({ ...formData, smtpPassword: e.target.value })} />
                                            </label>
                                        </div>
                                        <div className='admin-card-foot'>
                                            <Button type='button' variant='outlined' sx={PILL} disabled={loading}
                                                onClick={() => setFormData({ smtpPort: '', smtpHost: '', smtpUsername: '', smtpPassword: '', smtpDisplayName: '' })}>
                                                Clear
                                            </Button>
                                            <Button type='submit' variant='contained' color='primary' sx={PILL} disabled={loading}>
                                                {loading ? 'Updating...' : 'Update configuration'}
                                            </Button>
                                        </div>
                                    </section>
                                </form>
                            </CustomTabPanel>
                            {/* --- Time zone Tab --- */}
                            <CustomTabPanel value={value} index={8} className='admin-tabpanel'>
                                <PanelHeader title="Time zone" subtitle="The time zone used for your organisation's dates, reports and signature stamps." />
                                <div className='admin-card'>
                                    {value === 8 && <TimeZoneSettings />}
                                </div>
                            </CustomTabPanel>
                            {/* --- SMS / OTP Provider Tab --- */}
                            <CustomTabPanel value={value} index={5} className='admin-tabpanel'>
                                <PanelHeader title="SMS / OTP provider" subtitle="The SMS provider used to send one-time codes to signers." />
                                <div className='admin-card'>
                                    {value === 5 && <SmsProviderSettings onSaved={otpAvailability.refresh} />}
                                </div>
                            </CustomTabPanel>
                            <CustomTabPanel value={value} index={6} className='admin-tabpanel' fill>
                                <PanelHeader title="OTP activity" subtitle="SMS one-time code events on your organisation's documents. Read-only; codes are never shown." />
                                <div className='admin-card admin-fill-card'>
                                    {value === 6 && <OtpLogs />}
                                </div>
                            </CustomTabPanel>
                            <CustomTabPanel value={value} index={7} className='admin-tabpanel'>
                                <PanelHeader title="Reports" subtitle="Signing activity, turnaround, SMS verification and sign-ins for your organisation." />
                                {value === 7 && <ReportsOverview />}
                            </CustomTabPanel>
                            {/* --- Organization Workflows Tab --- */}
                            <CustomTabPanel value={value} index={4} className='admin-tabpanel'>
                                <PanelHeader title="Organization workflows" subtitle="Reusable signer lists that anyone in your organisation can send documents to." />
                                <div id='Organization Workflows' className='wf-panel'>
                                    <div className='wf-tabs' role='tablist' aria-label="workflow tabs">
                                        <button type='button' role='tab' aria-selected={value2 === 0} className={`wf-tab${value2 === 0 ? ' is-active' : ''}`}
                                            onClick={e => { setSigners([]); setWorkflow(''); setChecked(false); handleChange2(e, 0); }}>
                                            Saved workflows
                                        </button>
                                        <button type='button' role='tab' aria-selected={value2 === 1} className={`wf-tab${value2 === 1 ? ' is-active' : ''}`}
                                            onClick={e => { setSigners([]); setWorkflow(''); setUpdateWorkflow(false); setWfTitleUpdated(false); setChecked(false); handleChange2(e, 1); }}>
                                            Create new workflow
                                        </button>
                                    </div>

                                    {value2 === 0 && (
                                        <div className='wf-layout'>
                                            <section className='admin-card wf-list'>
                                                <div className='admin-card-head'>
                                                    <h3 className='admin-card-title'>{`${organizationWorkflows?.length || 0} saved ${organizationWorkflows?.length === 1 ? 'workflow' : 'workflows'}`}</h3>
                                                </div>
                                                <div className='wf-list-body'>
                                                    {organizationWorkflows && organizationWorkflows.length > 0 ? (
                                                        organizationWorkflows.map((wf) => (
                                                            <button
                                                                type='button'
                                                                key={wf.id}
                                                                aria-pressed={+workflow === wf.id}
                                                                className={`wf-item${+workflow === wf.id ? ' is-selected' : ''}`}
                                                                onClick={() => {
                                                                    setWorkflow(wf.id);
                                                                    setSelectedWorkflowTitle(wf.title);
                                                                    setSigners(wf.signers || []);
                                                                }}
                                                            >
                                                                <span className='wf-item-icon'><LuUsers aria-hidden="true" /></span>
                                                                <span className='wf-item-text'>
                                                                    <span className='wf-item-title'>{wf.title}</span>
                                                                    <span className='wf-item-meta'>{signerCount(wf.signers?.length || 0)}</span>
                                                                </span>
                                                                {+workflow === wf.id && <LuCheck className='wf-item-check' aria-hidden="true" />}
                                                            </button>
                                                        ))
                                                    ) : (
                                                        <p className='wf-empty'>No saved workflows yet. Use <b>Create new workflow</b> to add one.</p>
                                                    )}
                                                </div>
                                            </section>

                                            <section className='admin-card wf-detail'>
                                                {!workflow && !(signers?.length > 0) && (
                                                    <div className='wf-placeholder'>
                                                        <LuUsers aria-hidden="true" />
                                                        <p>Select a workflow to see and edit its signers.</p>
                                                    </div>
                                                )}
                                                {workflow && (
                                                    <div className='admin-card-head wf-detail-head'>
                                                        {editingTitle ? (
                                                            <div className='wf-title-edit'>
                                                                <input
                                                                    className='admin-input'
                                                                    type='text'
                                                                    aria-label='Workflow title'
                                                                    value={editingTitleValue}
                                                                    onChange={e => setEditingTitleValue(e.target.value)}
                                                                    autoFocus
                                                                    onKeyDown={e => {
                                                                        if (e.key === 'Enter') {
                                                                            if (editingTitleValue.trim() && editingTitleValue !== selectedworkflowtitle) {
                                                                                setSelectedWorkflowTitle(editingTitleValue.trim());
                                                                                setWfTitleUpdated(true);
                                                                                setEditingTitle(false);
                                                                                updateOrganizationWorkflow();
                                                                            } else {
                                                                                setEditingTitle(false);
                                                                            }
                                                                        }
                                                                    }}
                                                                />
                                                                <Button
                                                                    type="button"
                                                                    variant="contained"
                                                                    color="primary"
                                                                    sx={PILL}
                                                                    onClick={() => {
                                                                        if (editingTitleValue.trim() && editingTitleValue !== selectedworkflowtitle) {
                                                                            setSelectedWorkflowTitle(editingTitleValue.trim());
                                                                            setWfTitleUpdated(true);
                                                                            setEditingTitle(false);
                                                                            updateOrganizationWorkflow();
                                                                        } else {
                                                                            setEditingTitle(false);
                                                                        }
                                                                    }}
                                                                >
                                                                    Save
                                                                </Button>
                                                            </div>
                                                        ) : (
                                                            <>
                                                                <div className='wf-title'>
                                                                    <h3>{selectedworkflowtitle}</h3>
                                                                    <button
                                                                        type='button'
                                                                        className='admin-icon-btn'
                                                                        title="Edit title"
                                                                        aria-label="Edit title"
                                                                        onClick={() => {
                                                                            setEditingTitleValue(selectedworkflowtitle);
                                                                            setEditingTitle(true);
                                                                        }}
                                                                    >
                                                                        <LuPencil />
                                                                    </button>
                                                                </div>
                                                                <Button type="button" variant="outlined" color="error" sx={PILL}
                                                                    onClick={handleOpenDeleteDialog} startIcon={<LuTrash2 />}>
                                                                    Delete workflow
                                                                </Button>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                                {(signers?.length > 0 || workflow) && (
                                                    <div className='wf-body'>
                                                        {signers?.length > 0 && <SignersList signers={signers} removeSigner={removeSigner} moveSigner={moveSigner} updateSigner={updateSigner} otpAvailable={otpAvailability.available} otpMessage={otpAvailability.message} />}
                                                        {workflow && (
                                                            <AddSignerForm
                                                                onSubmit={addMailList}
                                                                checked={checked}
                                                                setChecked={setChecked}
                                                                emailInputRef={emailInputRef}
                                                                phoneNumberRef={phoneNumberRef}
                                                                phoneCodeRef={phoneCodeRef}
                                                                otpAvailable={otpAvailability.available}
                                                                otpLoading={otpAvailability.loading}
                                                                otpMessage={otpAvailability.message}
                                                            />
                                                        )}
                                                    </div>
                                                )}
                                                {workflow && (
                                                    (
                                                        (organizationWorkflows.find(wf => wf.id === workflow)?.signers?.length !== signers.length) ||
                                                        (organizationWorkflows.find(wf => wf.id === workflow)?.signers?.some((s, i) => s.email !== signers[i]?.email || (s.phone || '') !== (signers[i]?.phone || '')))
                                                    ) && (
                                                        <div className='admin-card-foot'>
                                                            <Button
                                                                type="button"
                                                                variant="contained"
                                                                color="primary"
                                                                sx={PILL}
                                                                onClick={updateOrganizationWorkflow}
                                                                disabled={workflowLoading}
                                                                startIcon={workflowLoading ? <CircularProgress size={16} color="inherit" /> : null}
                                                            >
                                                                {workflowLoading ? 'Processing...' : 'Update Workflow'}
                                                            </Button>
                                                        </div>
                                                    )
                                                )}
                                            </section>
                                        </div>
                                    )}

                                    {value2 === 1 && (
                                        <section className='admin-card wf-create'>
                                            <form id='wf-create-form' onSubmit={createOrganizationWorkflow} className='wf-body'>
                                                {!workflow && (
                                                    <label className='admin-field' htmlFor='wfTitle'>Workflow title
                                                        <input
                                                            id='wfTitle'
                                                            ref={wfTitleRef}
                                                            className='admin-input'
                                                            type='text'
                                                            placeholder="Add a title for the new workflow.."
                                                            required
                                                        />
                                                    </label>
                                                )}
                                                {signers?.length > 0
                                                    ? <SignersList signers={signers} removeSigner={removeSigner} moveSigner={moveSigner} updateSigner={updateSigner} otpAvailable={otpAvailability.available} otpMessage={otpAvailability.message} />
                                                    : <p className='wf-empty'>Add the people who sign, in the order they sign.</p>}
                                            </form>
                                            <div className='wf-body pt-0'>
                                                <AddSignerForm
                                                    onSubmit={addMailList}
                                                    checked={checked}
                                                    setChecked={setChecked}
                                                    emailInputRef={emailInputRef}
                                                    phoneNumberRef={phoneNumberRef}
                                                    phoneCodeRef={phoneCodeRef}
                                                    otpAvailable={otpAvailability.available}
                                                    otpLoading={otpAvailability.loading}
                                                    otpMessage={otpAvailability.message}
                                                />
                                            </div>
                                            {signers?.length > 0 && !workflow && (
                                                <div className='admin-card-foot'>
                                                    <Button
                                                        type="submit"
                                                        form='wf-create-form'
                                                        variant="contained"
                                                        color="primary"
                                                        sx={PILL}
                                                        disabled={workflowLoading}
                                                        startIcon={workflowLoading ? <CircularProgress size={16} color="inherit" /> : null}
                                                    >
                                                        {workflowLoading ? 'Processing...' : 'Save Workflow'}
                                                    </Button>
                                                </div>
                                            )}
                                        </section>
                                    )}
                                </div>
                            </CustomTabPanel>
                        </Box>
                    </div>
                </AppShell>
            </div>
        </>
    )
}

export default AdminDashboard